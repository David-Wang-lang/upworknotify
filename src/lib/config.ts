import fs from "node:fs";
import path from "node:path";

loadEnvFile();

function loadEnvFile() {
  const file = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function numberFrom(name: string, fallback: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export function databasePath() {
  const configured = process.env.DATABASE_PATH || "./data/app.db";
  if (configured === ":memory:") return configured;
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
}

export function getConfig() {
  return {
    nodeEnv: process.env.NODE_ENV || "development",
    appUrl: process.env.APP_URL || "http://localhost:3000",
    port: numberFrom("APP_PORT", 3000),
    databasePath: databasePath(),
    webhookPublicUrl: process.env.WEBHOOK_PUBLIC_URL?.trim() || process.env.APP_URL || "http://localhost:3000",
    heartbeatDelayedAfterMs: numberFrom("HEARTBEAT_DELAYED_AFTER_MS", 180_000),
    heartbeatOfflineAfterMs: numberFrom("HEARTBEAT_OFFLINE_AFTER_MS", 600_000),
    workerHeartbeatIntervalMs: numberFrom("WORKER_HEARTBEAT_INTERVAL_MS", 10_000),
    outboxPollIntervalMs: numberFrom("OUTBOX_POLL_INTERVAL_MS", 500),
    maxDeliveryAttempts: numberFrom("MAX_DELIVERY_ATTEMPTS", 5),
    logLevel: process.env.LOG_LEVEL || "info",
    logRetentionDays: numberFrom("LOG_RETENTION_DAYS", 30),
    notificationRetentionDays: numberFrom("NOTIFICATION_RETENTION_DAYS", 90),
    previewRetentionDays: numberFrom("PREVIEW_RETENTION_DAYS", 30),
  };
}

export function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Run npm run setup.`);
  return value;
}

export function encryptionKeyBytes() {
  const raw = requireEnv("ENCRYPTION_KEY");
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  const decoded = Buffer.from(raw, "base64");
  if (decoded.length === 32) return decoded;
  throw new Error("ENCRYPTION_KEY must be 32 bytes, as 64 hex characters or base64.");
}
