import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function generateApiKey() {
  const key = `un_${randomBytes(32).toString("base64url")}`;
  return { key, hash: hashApiKey(key), prefix: key.slice(0, 11) };
}

export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export function apiKeyMatches(key: string, hash: string | null) {
  if (!hash) return false;
  const actual = Buffer.from(hashApiKey(key));
  const expected = Buffer.from(hash);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
