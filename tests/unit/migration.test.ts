import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";

function statements(file: string) {
  return fs
    .readFileSync(file, "utf8")
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

describe("webhook migration", () => {
  it("keeps accounts and notifications while dropping mailbox credentials", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "un-migrate-")), "app.db");
    const db = new Database(file);
    db.pragma("foreign_keys = OFF");
    for (const statement of statements(path.join(process.cwd(), "drizzle/0000_init.sql"))) db.exec(statement);
    db.prepare(
      `INSERT INTO accounts (
        id, profile_name, gmail_address, encrypted_app_password, enabled, connection_status, created_at, updated_at
      ) VALUES ('account-1', 'North Profile', 'north@gmail.com', 'secret-password', 1, 'listening', '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z')`,
    ).run();
    db.prepare(
      `INSERT INTO mailbox_states (account_id, mailbox, uid_validity, last_processed_uid) VALUES ('account-1', 'INBOX', '9', 4)`,
    ).run();
    db.prepare(
      `INSERT INTO notifications (
        id, account_id, gmail_message_id, email_message_id, imap_uid, uid_validity, mailbox, subject, received_at, detected_at, created_at
      ) VALUES ('note-1', 'account-1', 'gmail-1', NULL, 4, '9', 'INBOX', 'John sent you a message', '2026-11-02T00:00:00.000Z', '2026-11-02T00:00:00.000Z', '2026-11-02T00:00:00.000Z')`,
    ).run();
    db.prepare(
      `INSERT INTO notification_deliveries (id, notification_id, status, attempts, created_at) VALUES ('job-1', 'note-1', 'pending', 0, '2026-11-02T00:00:00.000Z')`,
    ).run();

    for (const statement of statements(path.join(process.cwd(), "drizzle/0001_webhooks.sql"))) db.exec(statement);

    const account = db.prepare("SELECT profile_name, gmail_address, health_status, api_key_hash FROM accounts WHERE id = 'account-1'").get() as {
      profile_name: string;
      gmail_address: string;
      health_status: string;
      api_key_hash: string | null;
    };
    const notification = db.prepare("SELECT subject, gmail_message_id, is_test FROM notifications WHERE id = 'note-1'").get() as {
      subject: string;
      gmail_message_id: string;
      is_test: number;
    };
    const delivery = db.prepare("SELECT status FROM notification_deliveries WHERE id = 'job-1'").get() as { status: string };
    const columns = db.prepare("PRAGMA table_info(accounts)").all() as Array<{ name: string }>;
    expect(account.profile_name).toBe("North Profile");
    expect(account.gmail_address).toBe("north@gmail.com");
    expect(account.health_status).toBe("pending_setup");
    expect(account.api_key_hash).toBeNull();
    expect(notification.subject).toBe("John sent you a message");
    expect(notification.gmail_message_id).toBe("gmail-1");
    expect(notification.is_test).toBe(0);
    expect(delivery.status).toBe("pending");
    expect(columns.map((column) => column.name)).not.toContain("encrypted_app_password");
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'mailbox_states'").get()).toBeUndefined();
    db.close();
  });
});
