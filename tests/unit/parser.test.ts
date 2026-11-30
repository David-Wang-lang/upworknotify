import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isUpworkNotification } from "@/services/upwork/email-filter";
import {
  findUpworkLink,
  greetedName,
  isSafeUpworkUrl,
  isTimestamp,
  parseUpworkEmail,
} from "@/services/upwork/email-parser";
import { resolveUpworkAccount } from "@/services/upwork/account-resolver";
import type { AccountRow } from "@/db/repositories/accounts";

const text = readFileSync(new URL("../fixtures/upwork-message.txt", import.meta.url), "utf8");
const html = readFileSync(new URL("../fixtures/upwork-message.html", import.meta.url), "utf8");

describe("Upwork email filter", () => {
  it("accepts the Upwork sender domain and a message subject", () => {
    expect(
      isUpworkNotification({
        from: "Upwork Notifications <noreply@email.upwork.com>",
        subject: "John Smith sent you a message",
      }),
    ).toBe(true);
  });

  it("rejects a display name that is not the real sender", () => {
    expect(isUpworkNotification({ from: "Upwork <person@gmail.com>", subject: "You have a message" })).toBe(false);
  });

  it("rejects Upwork mail that is not a message notification", () => {
    expect(isUpworkNotification({ from: "news@email.upwork.com", subject: "Weekly digest" })).toBe(false);
  });
});

describe("Upwork email parser", () => {
  it("parses a plain-text notification without guessing", () => {
    const parsed = parseUpworkEmail({
      messageId: "<msg@email.upwork.com>",
      from: "noreply@email.upwork.com",
      to: "account-a@gmail.com",
      subject: "John Smith sent you a message",
      text,
      receivedAt: "2026-11-30T15:42:15.000Z",
    });
    expect(parsed?.clientName).toBe("John Smith");
    expect(parsed?.projectTitle).toBe("Senior Full Stack Developer");
    expect(parsed?.greetedName).toBe("Alex");
    expect(parsed?.messagePreview).toContain("schedule a quick interview");
    expect(parsed?.conversationUrl).toBe("https://www.upwork.com/ab/messages/rooms/room_123");
  });

  it("parses an HTML-only notification", () => {
    const parsed = parseUpworkEmail({
      from: "noreply@email.upwork.com",
      to: "account-a@gmail.com",
      subject: "New message",
      html,
    });
    expect(parsed?.greetedName).toBe("Priya");
    expect(parsed?.clientName).toBe("Jane Doe");
    expect(parsed?.projectTitle).toBe("Mobile app redesign");
    expect(parsed?.messagePreview).toContain("talk tomorrow");
    expect(parsed?.conversationUrl).toContain("room_html");
  });

  it("leaves missing fields empty", () => {
    const parsed = parseUpworkEmail({
      from: "noreply@email.upwork.com",
      to: "account-a@gmail.com",
      subject: "You have a message",
      text: "Thanks for applying.",
    });
    expect(parsed?.clientName).toBeNull();
    expect(parsed?.projectTitle).toBeNull();
    expect(parsed?.greetedName).toBeNull();
    expect(parsed?.conversationUrl).toBeNull();
  });

  it("identifies helpers", () => {
    expect(greetedName("Dear Sam,\nHello")).toBe("Sam");
    expect(isTimestamp("10:42 AM")).toBe(true);
    expect(isTimestamp("Thanks for the update")).toBe(false);
    expect(isSafeUpworkUrl("https://www.upwork.com/ab/messages/rooms/1")).toBe(true);
    expect(isSafeUpworkUrl("http://www.upwork.com/ab/messages/rooms/1")).toBe(false);
    expect(findUpworkLink("see https://evil.example/upwork.com/nope")).toBeNull();
  });
});

describe("account resolver", () => {
  it("uses the configured mailbox instead of the greeting name", () => {
    const accounts = [
      { id: "1", gmailAddress: "a@gmail.com", profileName: "Profile A" },
      { id: "2", gmailAddress: "b@gmail.com", profileName: "Profile B" },
    ] as AccountRow[];
    expect(resolveUpworkAccount(accounts, "B@gmail.com")?.profileName).toBe("Profile B");
    expect(resolveUpworkAccount(accounts, "alex@gmail.com")).toBeNull();
  });
});
