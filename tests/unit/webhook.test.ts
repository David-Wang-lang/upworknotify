import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "un-webhook-")), "app.db");
process.env.ENCRYPTION_KEY = "33".repeat(32);
process.env.SESSION_SECRET = "session-secret-session-secret-session";
process.env.WEBHOOK_PUBLIC_URL = "https://tunnel.example.com";

let createManagedAccount: typeof import("@/services/accounts/account-service").createManagedAccount;
let updateManagedAccount: typeof import("@/services/accounts/account-service").updateManagedAccount;
let getPublicAccount: typeof import("@/services/accounts/account-service").getPublicAccount;
let authorizeWebhook: typeof import("@/services/webhooks/upwork-webhook").authorizeWebhook;
let ingestUpworkWebhook: typeof import("@/services/webhooks/upwork-webhook").ingestUpworkWebhook;
let recordAccountHeartbeat: typeof import("@/services/webhooks/upwork-webhook").recordAccountHeartbeat;
let renderAppsScript: typeof import("@/services/apps-script/render").renderAppsScript;
let listDueDeliveries: typeof import("@/db/repositories/notifications").listDueDeliveries;
let findAccount: typeof import("@/db/repositories/accounts").findAccount;
let updateAccount: typeof import("@/db/repositories/accounts").updateAccount;
let listNotifications: typeof import("@/db/repositories/notifications").listNotifications;

beforeAll(async () => {
  const accounts = await import("@/services/accounts/account-service");
  const repo = await import("@/db/repositories/accounts");
  const notifications = await import("@/db/repositories/notifications");
  const webhooks = await import("@/services/webhooks/upwork-webhook");
  const script = await import("@/services/apps-script/render");
  createManagedAccount = accounts.createManagedAccount;
  updateManagedAccount = accounts.updateManagedAccount;
  getPublicAccount = accounts.getPublicAccount;
  findAccount = repo.findAccount;
  updateAccount = repo.updateAccount;
  authorizeWebhook = webhooks.authorizeWebhook;
  ingestUpworkWebhook = webhooks.ingestUpworkWebhook;
  recordAccountHeartbeat = webhooks.recordAccountHeartbeat;
  renderAppsScript = script.renderAppsScript;
  listDueDeliveries = notifications.listDueDeliveries;
  listNotifications = notifications.listNotifications;
});

function request(key: string) {
  return new Request("https://tunnel.example.com/api/webhooks/upwork", {
    method: "POST",
    headers: { authorization: `Bearer ${key}` },
  });
}

function message(accountId: string, gmailMessageId: string, extra: Record<string, unknown> = {}) {
  return {
    accountId,
    gmailMessageId,
    sender: "Upwork Notification <noreply@email.upwork.com>",
    recipient: "north@gmail.com",
    subject: "John Smith sent you a message",
    text: "Hi Alex,\n\nThanks for the proposal about the API project.\nhttps://www.upwork.com/ab/messages/rooms/abc",
    html: null,
    receivedAt: "2026-11-30T15:00:00.000Z",
    detectedAt: "2026-11-30T15:00:02.000Z",
    test: false,
    ...extra,
  };
}

describe("webhook accounts", () => {
  it("creates an account without a Gmail credential and hashes the key", async () => {
    const created = createManagedAccount({ profileName: "North Profile", gmailAddress: "north@gmail.com" });
    expect(created.apiKey.startsWith("un_")).toBe(true);
    expect(created.account.profileName).toBe("North Profile");
    expect(getPublicAccount(created.account.id)?.healthStatus).toBe("pending_setup");
    const { findAccount: load } = await import("@/db/repositories/accounts");
    const row = load(created.account.id);
    expect(row?.apiKeyHash).not.toBe(created.apiKey);
    expect(row?.apiKeyHash).toHaveLength(64);
    expect(JSON.stringify(row)).not.toContain(created.apiKey);

    const script = renderAppsScript({ accountId: created.account.id, apiKey: created.apiKey });
    for (const name of ["setup", "forwardUpworkMessages", "testLatest", "testSample", "checkSetup", "sendToWebhook", "getSettings", "removeTriggers"]) {
      expect(script.script).toContain(`function ${name}(`);
    }
    expect(script.script).toContain("https://tunnel.example.com");
    expect(script.script).toContain(created.account.id);
    expect(script.script).toContain(created.apiKey);
    expect(script.script).not.toContain("api.telegram.org");
    expect(script.webhookUrl).toBe("https://tunnel.example.com");

    const auth = authorizeWebhook(request(created.apiKey), created.account.id);
    expect("account" in auth).toBe(true);
    const denied = authorizeWebhook(request("un_wrong-key-wrong-key-wrong"), created.account.id);
    expect("error" in denied && denied.status).toBe(401);

    const first = ingestUpworkWebhook(created.account.id, message(created.account.id, "gmail-1"));
    const second = ingestUpworkWebhook(created.account.id, message(created.account.id, "gmail-1"));
    expect(first.body.duplicate).toBe(false);
    expect(second.body.duplicate).toBe(true);
    const dueBy = new Date(Date.now() + 60_000).toISOString();
    expect(listDueDeliveries(dueBy, 20)).toHaveLength(1);
    expect(getPublicAccount(created.account.id)?.profileName).toBe("North Profile");
    expect(getPublicAccount(created.account.id)?.lastNotificationAt).toBe("2026-11-30T15:00:00.000Z");

    const ignored = ingestUpworkWebhook(
      created.account.id,
      message(created.account.id, "gmail-2", { sender: "Ada <ada@example.com>", subject: "Lunch tomorrow" }),
    );
    expect(ignored.body.ignored).toBe(true);
    expect(listDueDeliveries(dueBy, 20)).toHaveLength(1);

    const sample = ingestUpworkWebhook(
      created.account.id,
      message(created.account.id, "sample-1", { test: true, sender: "nobody@example.com", subject: "sample" }),
    );
    expect(sample.body.ok).toBe(true);
    const rows = listNotifications({ page: 1, pageSize: 20 }).rows;
    expect(rows.find((row) => row.subject === "sample")?.isTest).toBe(true);
    expect(rows.find((row) => row.subject === "John Smith sent you a message")?.clientName).toBe("John Smith");

    const stored = findAccount(created.account.id);
    if (!stored) throw new Error("missing account");
    recordAccountHeartbeat(stored, true, null);
    expect(getPublicAccount(created.account.id)?.healthStatus).toBe("active");
    updateAccount(created.account.id, { lastHeartbeatAt: new Date(Date.now() - 11 * 60 * 1000).toISOString() });
    expect(getPublicAccount(created.account.id)?.healthStatus).toBe("offline");

    updateManagedAccount(created.account.id, { enabled: false });
    const disabled = authorizeWebhook(request(created.apiKey), created.account.id);
    expect("error" in disabled && disabled.status).toBe(403);
    expect(getPublicAccount(created.account.id)?.healthStatus).toBe("disabled");
  });
});
