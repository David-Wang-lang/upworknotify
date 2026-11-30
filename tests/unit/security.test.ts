import { beforeAll, describe, expect, it } from "vitest";
import { encryptSecret, decryptSecret } from "@/lib/encryption";
import { createSessionToken, verifySessionToken } from "@/lib/session";
import { escapeHtml, formatTelegramMessage } from "@/services/telegram/message-formatter";
import { sampleTelegramText } from "@/services/telegram/sample";
import { retryDelayMs } from "@/lib/errors";
import { redact } from "@/lib/redact";

beforeAll(() => {
  process.env.ENCRYPTION_KEY = "11".repeat(32);
  process.env.SESSION_SECRET = "session-secret-session-secret-session";
});

describe("encryption", () => {
  it("round-trips a secret and uses a fresh iv", () => {
    const first = encryptSecret("gmail app password");
    const second = encryptSecret("gmail app password");
    expect(first).not.toBe(second);
    expect(decryptSecret(first)).toBe("gmail app password");
  });
});

describe("session", () => {
  it("rejects a tampered token", () => {
    const token = createSessionToken({ id: "user-1", username: "admin" });
    expect(verifySessionToken(token)?.username).toBe("admin");
    expect(verifySessionToken(`${token}x`)).toBeNull();
  });
});

describe("telegram formatter", () => {
  it("escapes html and leads with the profile name", () => {
    const text = formatTelegramMessage({
      profileName: "Profile A <ops>",
      gmailAddress: "account-a@gmail.com",
      email: {
        clientName: "O'Brien & Co",
        projectTitle: null,
        subject: "Hello <script>",
        greetedName: null,
        messagePreview: "Line <b>one</b>",
        conversationUrl: "https://www.upwork.com/ab/messages/rooms/1",
        receivedAt: "2026-11-30T15:42:15.000Z",
      },
    });
    expect(text).toContain("Profile A &lt;ops&gt;");
    expect(text).toContain("O&#39;Brien &amp; Co".replace("&#39;", "'") ? "O'Brien &amp; Co" : "O'Brien &amp; Co");
    expect(text).toContain("&lt;script&gt;");
    expect(text).toContain("https://www.upwork.com/ab/messages/rooms/1");
    expect(text).not.toContain("<script>");
    expect(escapeHtml(`a<b>&`)).toBe("a&lt;b&gt;&amp;");
  });

  it("builds a sample without a real email", () => {
    const text = sampleTelegramText({ profileName: "Profile A", gmailAddress: "account-a@gmail.com" });
    expect(text).toContain("TEST");
    expect(text).toContain("Profile A");
    expect(text).toContain("John Smith");
    expect(text).toContain("View on Upwork");
  });

  it("drops unsafe urls", () => {
    const text = formatTelegramMessage({
      profileName: "Profile A",
      gmailAddress: "a@gmail.com",
      email: {
        clientName: null,
        projectTitle: null,
        subject: null,
        greetedName: null,
        messagePreview: null,
        conversationUrl: "https://evil.example/phish",
        receivedAt: "2026-11-30T15:42:15.000Z",
      },
    });
    expect(text).not.toContain("evil.example");
  });
});

describe("delivery retry", () => {
  it("follows the retry schedule and honors retry_after", () => {
    expect(retryDelayMs(1)).toBe(2_000);
    expect(retryDelayMs(2)).toBe(5_000);
    expect(retryDelayMs(3)).toBe(15_000);
    expect(retryDelayMs(4)).toBe(60_000);
    expect(retryDelayMs(2, 9)).toBe(9_000);
  });
});

describe("redaction", () => {
  it("removes tokens and secret fields", () => {
    expect(redact({ botToken: "123456:abc", note: "ok" })).toEqual({ botToken: "[redacted]", note: "ok" });
    expect(redact("token 123456789:abcdefghijklmnopqrstuvwxyz")).toBe("token [redacted]");
    expect(redact("key un_abcdefghijklmnopqrstuvwxyz123456")).toBe("key [redacted]");
  });
});
