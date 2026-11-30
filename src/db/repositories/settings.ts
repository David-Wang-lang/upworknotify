import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { getConfig } from "@/lib/config";
import { decryptSecret, encryptSecret } from "@/lib/encryption";
import { nowIso } from "@/lib/time";
import type { EmailFilter } from "@/types";

export const SETTING_KEYS = {
  telegramBotToken: "telegram.bot_token",
  telegramChannelId: "telegram.channel_id",
  heartbeatDelayedAfterMs: "monitoring.heartbeat_delayed_after_ms",
  heartbeatOfflineAfterMs: "monitoring.heartbeat_offline_after_ms",
  maxDeliveryAttempts: "delivery.max_attempts",
  logRetentionDays: "retention.log_days",
  notificationRetentionDays: "retention.notification_days",
  previewRetentionDays: "retention.preview_days",
  senderDomains: "filter.sender_domains",
  subjectIncludes: "filter.subject_includes",
  previewMaxChars: "format.preview_max_chars",
} as const;

function readRaw(key: string) {
  return getDb().select().from(settings).where(eq(settings.key, key)).get()?.value ?? null;
}

export function writeSetting(key: string, value: string) {
  const timestamp = nowIso();
  getDb()
    .insert(settings)
    .values({ key, value, updatedAt: timestamp })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: timestamp } })
    .run();
}

export function getTelegramToken() {
  const stored = readRaw(SETTING_KEYS.telegramBotToken);
  if (!stored) return null;
  return decryptSecret(stored);
}

export function setTelegramToken(token: string) {
  writeSetting(SETTING_KEYS.telegramBotToken, encryptSecret(token));
}

export function hasTelegramToken() {
  return Boolean(readRaw(SETTING_KEYS.telegramBotToken));
}

export function getTelegramChannelId() {
  return readRaw(SETTING_KEYS.telegramChannelId);
}

export function setTelegramChannelId(channelId: string) {
  writeSetting(SETTING_KEYS.telegramChannelId, channelId);
}

function numberSetting(key: string, fallback: number) {
  const raw = readRaw(key);
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

function stringListSetting(key: string, fallback: string[]) {
  const raw = readRaw(key);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return fallback;
    const values = parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    return values.length ? values : fallback;
  } catch {
    return fallback;
  }
}

export function getRuntimeSettings() {
  const config = getConfig();
  return {
    heartbeatDelayedAfterMs: numberSetting(SETTING_KEYS.heartbeatDelayedAfterMs, config.heartbeatDelayedAfterMs),
    heartbeatOfflineAfterMs: numberSetting(SETTING_KEYS.heartbeatOfflineAfterMs, config.heartbeatOfflineAfterMs),
    maxDeliveryAttempts: numberSetting(SETTING_KEYS.maxDeliveryAttempts, config.maxDeliveryAttempts),
    logRetentionDays: numberSetting(SETTING_KEYS.logRetentionDays, config.logRetentionDays),
    notificationRetentionDays: numberSetting(
      SETTING_KEYS.notificationRetentionDays,
      config.notificationRetentionDays,
    ),
    previewRetentionDays: numberSetting(SETTING_KEYS.previewRetentionDays, config.previewRetentionDays),
    previewMaxChars: numberSetting(SETTING_KEYS.previewMaxChars, 700),
    senderDomains: stringListSetting(SETTING_KEYS.senderDomains, ["email.upwork.com"]),
    subjectIncludes: stringListSetting(SETTING_KEYS.subjectIncludes, ["message"]),
  };
}

export function getEmailFilter(): EmailFilter {
  const runtime = getRuntimeSettings();
  return { senderDomains: runtime.senderDomains, subjectIncludes: runtime.subjectIncludes };
}

export function savePlainSettings(values: Record<string, string>) {
  for (const [key, value] of Object.entries(values)) writeSetting(key, value);
}
