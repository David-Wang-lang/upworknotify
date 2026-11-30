import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { getRuntimeSettings } from "@/db/repositories/settings";
import { accounts } from "@/db/schema";
import { apiKeyMatches } from "@/lib/api-key";
import { nowIso } from "@/lib/time";
import { accountHealth } from "@/services/accounts/health";
import type { PublicAccount } from "@/types";

export type AccountRow = typeof accounts.$inferSelect;

export function listAccounts() {
  return getDb().select().from(accounts).all();
}

export function findAccount(id: string) {
  return getDb().select().from(accounts).where(eq(accounts.id, id)).get();
}

export function findAccountByApiKey(token: string) {
  for (const account of listAccounts()) {
    if (apiKeyMatches(token, account.apiKeyHash)) return account;
  }
  return null;
}

export function insertAccount(input: typeof accounts.$inferInsert) {
  getDb().insert(accounts).values(input).run();
}

export function updateAccount(id: string, patch: Partial<typeof accounts.$inferInsert>) {
  getDb()
    .update(accounts)
    .set({ ...patch, updatedAt: nowIso() })
    .where(eq(accounts.id, id))
    .run();
}

export function deleteAccount(id: string) {
  getDb().delete(accounts).where(eq(accounts.id, id)).run();
}

export function toPublicAccount(row: AccountRow): PublicAccount {
  const runtime = getRuntimeSettings();
  return {
    id: row.id,
    profileName: row.profileName,
    gmailAddress: row.gmailAddress,
    upworkProfileUrl: row.upworkProfileUrl,
    color: row.color,
    notes: row.notes,
    telegramChannelId: row.telegramChannelId,
    enabled: row.enabled,
    healthStatus: accountHealth({
      enabled: row.enabled,
      lastHeartbeatAt: row.lastHeartbeatAt,
      lastError: row.lastError,
      delayedAfterMs: runtime.heartbeatDelayedAfterMs,
      offlineAfterMs: runtime.heartbeatOfflineAfterMs,
    }),
    lastHeartbeatAt: row.lastHeartbeatAt,
    lastNotificationAt: row.lastNotificationAt,
    lastError: row.lastError,
    apiKeyPrefix: row.apiKeyPrefix,
    apiKeySet: Boolean(row.apiKeyHash),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
