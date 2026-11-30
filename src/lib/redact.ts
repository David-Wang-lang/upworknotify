const SECRET_KEY = /password|token|secret|authorization|cookie|credential|api[-_ ]?key/i;
const BOT_TOKEN = /\b\d{6,}:[A-Za-z0-9_-]{20,}\b/g;
const API_KEY = /\bun_[A-Za-z0-9_-]{20,}\b/g;

export function redactString(value: string) {
  return value.replace(BOT_TOKEN, "[redacted]").replace(API_KEY, "[redacted]");
}

export function redact(value: unknown): unknown {
  if (typeof value === "string") return redactString(value);
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== "object") return value;
  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    output[key] = SECRET_KEY.test(key) ? "[redacted]" : redact(entry);
  }
  return output;
}
