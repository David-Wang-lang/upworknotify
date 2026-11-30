import type { EmailFilter, ParsedUpworkEmail } from "@/types";
import { isUpworkNotification } from "@/services/upwork/email-filter";

export type RawEmail = {
  messageId?: string | null;
  from: string;
  to: string;
  subject: string;
  text?: string | null;
  html?: string | null;
  receivedAt?: string | null;
};

const TIMESTAMP_LINE =
  /^(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?|(?:mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[, ]+\d{1,2}(?:,)?(?:\s+\d{4})?(?:\s+\d{1,2}:\d{2}(?:\s*(?:am|pm))?)?|\d{4}-\d{2}-\d{2}(?:[t ]\d{2}:\d{2}(?::\d{2})?(?:z|[+-]\d{2}:?\d{2})?)?)$/i;

export function isTimestamp(line: string) {
  const value = line.trim();
  if (!value || value.length > 48) return false;
  return TIMESTAMP_LINE.test(value);
}

export function greetedName(text: string) {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const match = line.match(/^(?:hi|hello|hey|dear)\s+([^,!\n]{1,80})[,!]?\s*$/i);
    if (!match?.[1]) continue;
    const name = match[1].trim();
    if (!name || isTimestamp(name)) continue;
    return name;
  }
  return null;
}

export function isSafeUpworkUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    return url.hostname === "upwork.com" || url.hostname === "www.upwork.com";
  } catch {
    return false;
  }
}

export function findUpworkLink(input: string) {
  const matches = input.match(/https?:\/\/(?:www\.)?upwork\.com\/[^\s"'<>]+/gi) ?? [];
  for (const match of matches) {
    const cleaned = match.replace(/[),.;]+$/g, "");
    if (isSafeUpworkUrl(cleaned)) return cleaned;
  }
  return null;
}

export function htmlToText(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"');
}

const BOILERPLATE =
  /^(view message|view on upwork|reply|unsubscribe|you(?:'re| are) receiving|this email was sent|upwork notifications|new upwork message|click here)$/i;

export function extractMessagePreview(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const kept: string[] = [];
  for (const line of lines) {
    if (isTimestamp(line) || BOILERPLATE.test(line)) continue;
    if (/^(?:hi|hello|hey|dear)\s+/i.test(line) && line.length < 80) continue;
    if (/sent you a message|you have (?:a )?new message|unread messages/i.test(line)) continue;
    if (findUpworkLink(line) && line.length < 180) continue;
    kept.push(line);
  }
  const preview = kept.join("\n").trim();
  return preview || null;
}

function clientNameFrom(subject: string, text: string) {
  const subjectMatch = subject.match(/^(.+?)\s+sent you (?:a )?messages?\b/i);
  if (subjectMatch?.[1] && !/upwork/i.test(subjectMatch[1])) return subjectMatch[1].trim();
  const bodyMatch = text.match(/(?:new message from|message from)\s+([^\n.]{2,80})/i);
  if (bodyMatch?.[1] && !/upwork/i.test(bodyMatch[1])) return bodyMatch[1].trim();
  return null;
}

function projectTitleFrom(subject: string, text: string) {
  const about = text.match(/\babout\s+([^\n.]{3,140})/i) ?? subject.match(/\babout\s+([^\n.]{3,140})/i);
  if (about?.[1]) return about[1].trim();
  const labeled = text.match(/\b(?:project|job|contract)\s*:\s*([^\n]{3,140})/i);
  if (labeled?.[1]) return labeled[1].trim();
  return null;
}

export function parseUpworkEmail(email: RawEmail, filter?: EmailFilter): ParsedUpworkEmail | null {
  if (filter && !isUpworkNotification({ from: email.from, subject: email.subject }, filter)) return null;
  const textSource = email.text?.trim() ? email.text : email.html ? htmlToText(email.html) : "";
  const combined = `${textSource}\n${email.html ?? ""}`;
  return {
    messageId: email.messageId?.trim() || "",
    from: email.from,
    to: email.to,
    subject: email.subject,
    clientName: clientNameFrom(email.subject, textSource),
    projectTitle: projectTitleFrom(email.subject, textSource),
    greetedName: greetedName(textSource),
    messagePreview: extractMessagePreview(textSource),
    conversationUrl: findUpworkLink(combined),
    receivedAt: email.receivedAt || new Date(0).toISOString(),
  };
}
