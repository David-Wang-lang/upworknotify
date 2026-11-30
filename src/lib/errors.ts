const BOT_TOKEN = /\b\d{6,}:[A-Za-z0-9_-]{20,}\b/g;
const API_KEY = /\bun_[A-Za-z0-9_-]{20,}\b/g;

export function errorText(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(BOT_TOKEN, "[redacted]").replace(API_KEY, "[redacted]").slice(0, 300);
}

export const RETRY_DELAYS_MS = [0, 2_000, 5_000, 15_000, 60_000];

export function retryDelayMs(completedAttempts: number, retryAfterSeconds?: number) {
  if (retryAfterSeconds && retryAfterSeconds > 0) return retryAfterSeconds * 1000;
  const index = Math.min(Math.max(completedAttempts, 1), RETRY_DELAYS_MS.length - 1);
  return RETRY_DELAYS_MS[index] ?? 60_000;
}
