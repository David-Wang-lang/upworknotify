import { randomUUID } from "node:crypto";
import { findAccount } from "@/db/repositories/accounts";
import { accountForApiKey } from "@/services/accounts/account-service";
import { updateAccount } from "@/db/repositories/accounts";
import { getEmailFilter, getTelegramChannelId } from "@/db/repositories/settings";
import { persistUpworkNotification } from "@/db/repositories/notifications";
import { hashApiKey } from "@/lib/api-key";
import { recordLog } from "@/lib/system-log";
import { nowIso } from "@/lib/time";
import { parseUpworkEmail } from "@/services/upwork/email-parser";
import { wakeDelivery } from "@/services/telegram/delivery-service";
import type { AccountRow } from "@/db/repositories/accounts";
import type { webhookEmailSchema } from "@/lib/validation";
import type { z } from "zod";

const hits = new Map<string, number[]>();

export function allowWebhook(key: string, limit = 120, windowMs = 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5_000) {
    const oldest = hits.keys().next().value;
    if (oldest) hits.delete(oldest);
  }
  return true;
}

export function readAccountId(data: unknown) {
  if (!data || typeof data !== "object" || !("accountId" in data)) return null;
  const value = (data as { accountId?: unknown }).accountId;
  return typeof value === "string" ? value : null;
}

export function bearerToken(request: Request) {
  const header = request.headers.get("authorization");
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

export type WebhookAuth = { account: AccountRow } | { error: string; status: number };

export function authorizeWebhook(request: Request, accountId: string): WebhookAuth {
  const token = bearerToken(request);
  if (!token) return { error: "Unauthorized", status: 401 };
  if (!allowWebhook(hashApiKey(token))) return { error: "Too many requests.", status: 429 };
  const account = accountForApiKey(token, accountId);
  if (!account) return { error: "Unauthorized", status: 401 };
  if (!account.enabled) return { error: "Account is disabled.", status: 403 };
  return { account };
}

export function recordAccountHeartbeat(account: AccountRow, ok: boolean, error: string | null) {
  const timestamp = nowIso();
  updateAccount(account.id, {
    lastHeartbeatAt: timestamp,
    lastError: ok ? null : error || "Apps Script reported an error.",
    healthStatus: ok ? "active" : "error",
  });
  if (!ok) {
    recordLog({
      level: "warn",
      service: "webhook",
      accountId: account.id,
      message: "Apps Script reported an error",
      metadata: { error: error || "Apps Script reported an error." },
    });
  }
}

type WebhookEmail = z.infer<typeof webhookEmailSchema>;

export function ingestUpworkWebhook(accountId: string, payload: WebhookEmail) {
  const account = findAccount(accountId);
  if (!account) return { status: 401, body: { error: "Unauthorized" } };
  const receivedAt = new Date(payload.receivedAt).toISOString();
  const detectedAt = payload.detectedAt ? new Date(payload.detectedAt).toISOString() : nowIso();
  const email = {
    messageId: payload.gmailMessageId,
    from: payload.sender,
    to: payload.recipient,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
    receivedAt,
  };
  const filter = getEmailFilter();
  const parsed = parseUpworkEmail(email, payload.test ? undefined : filter);
  if (!parsed) {
    recordLog({
      level: "info",
      service: "webhook",
      accountId: account.id,
      message: "Ignored a webhook that was not an Upwork message",
      metadata: { gmailMessageId: payload.gmailMessageId },
    });
    return { status: 200, body: { ok: true, ignored: true } };
  }

  const outcome = persistUpworkNotification({
    id: randomUUID(),
    deliveryId: randomUUID(),
    accountId: account.id,
    gmailMessageId: payload.gmailMessageId,
    emailMessageId: null,
    fromAddress: parsed.from,
    toAddress: parsed.to,
    subject: parsed.subject,
    clientName: parsed.clientName,
    projectTitle: parsed.projectTitle,
    greetedName: parsed.greetedName,
    messagePreview: parsed.messagePreview,
    conversationUrl: parsed.conversationUrl,
    receivedAt: parsed.receivedAt,
    detectedAt,
    isTest: payload.test,
    channelId: account.telegramChannelId || getTelegramChannelId(),
  });

  if (outcome === "created") {
    recordLog({
      level: "info",
      service: "webhook",
      accountId: account.id,
      message: payload.test ? "Stored a test Upwork notification" : "Stored an Upwork notification",
      metadata: { gmailMessageId: payload.gmailMessageId, profileName: account.profileName },
    });
    wakeDelivery();
  }

  return { status: 200, body: { ok: true, duplicate: outcome === "duplicate", id: outcome === "created" ? payload.gmailMessageId : undefined } };
}
