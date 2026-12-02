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

const INVISIBLE = /[\u00ad\u200b\u200c\u200d\u2060\ufeff\u034f\u180e\u034f]|͏/g;

const FOOTER =
  /^(?:view on upwork|view message|view your message(?: and send a reply)?\.?|or, you can respond(?: by)?|replying to this email|download the upwork app|mobile app|follow us|privacy policy|contact support|notification settings|find work|ask uma|ad products|release notes|log in|sign in|unread message from|for android|for iphone)\b/i;

function normalizeLine(raw: string) {
  return raw
    .replace(INVISIBLE, "")
    .replace(/\u00a0/g, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\s(]+$/g, "")
    .trim();
}

function initialsOf(name: string) {
  const letters = name
    .split(/\s+/)
    .map((part) => part.replace(/[^A-Za-z]/g, ""))
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() ?? "");
  return letters.join("");
}

function isUtcStamp(line: string) {
  return /^\d{1,2}:\d{2}\s*(?:am|pm)\s+utc\b/i.test(line);
}

export function clientMessage(value: string, context?: { clientName?: string | null; projectTitle?: string | null }) {
  const lines = value.split(/\r?\n/).map(normalizeLine).filter((line) => line && !/^[\W_]+$/u.test(line));
  const client = normalizeLine(context?.clientName ?? "").toLowerCase();
  const project = normalizeLine(context?.projectTitle ?? "").toLowerCase();
  const initials = client ? initialsOf(context?.clientName ?? "") : "";
  let start = -1;
  lines.forEach((line, index) => {
    if (isUtcStamp(line)) start = index;
  });
  const slice = start >= 0 ? lines.slice(start + 1) : lines;
  const kept: string[] = [];
  for (const line of slice) {
    if (FOOTER.test(line) || /lytton ave|palo alto|upwork global llc|©/i.test(line)) break;
    if (isTimestamp(line) || isUtcStamp(line)) continue;
    if (initials && line.toUpperCase() === initials && kept.length === 0) continue;
    if (client && line.toLowerCase() === client) continue;
    if (project && line.toLowerCase() === project) continue;
    if (start < 0) {
      if (FOOTER.test(line)) continue;
      if (/^(?:hi|hello|hey|dear)\s+/i.test(line) && line.length < 80) continue;
      if (/sent you a message|you have (?:a )?new message|unread messages/i.test(line)) continue;
    }
    kept.push(line);
  }
  const preview = kept.join("\n").trim();
  return preview || null;
}

export function cleanMessagePreview(value: string) {
  return clientMessage(value);
}

export function extractMessagePreview(text: string, context?: { clientName?: string | null; projectTitle?: string | null }) {
  return clientMessage(text, context);
}

function clientNameFrom(subject: string, text: string) {
  const subjectMatch = subject.match(/^(.+?)\s+sent you (?:a )?messages?\b/i);
  if (subjectMatch?.[1] && !/upwork/i.test(subjectMatch[1])) return subjectMatch[1].trim();
  const bodyMatch = text.match(/(?:new message from|message from)\s+([^\n.]{2,80})/i);
  if (bodyMatch?.[1] && !/upwork/i.test(bodyMatch[1])) return bodyMatch[1].trim();
  return null;
}

function trimLabel(value: string) {
  return value.replace(/\s*\(.*$/, "").replace(/\s+/g, " ").trim();
}

function projectTitleFrom(subject: string, text: string) {
  const about = text.match(/\babout\s+([^\n.]{3,180})/i) ?? subject.match(/\babout\s+([^\n.]{3,180})/i);
  if (about?.[1]) return trimLabel(about[1]);
  const labeled = text.match(/\b(?:project|job|contract)\s*:\s*([^\n]{3,180})/i);
  if (labeled?.[1]) return trimLabel(labeled[1]);
  return null;
}

export function parseUpworkEmail(email: RawEmail, filter?: EmailFilter): ParsedUpworkEmail | null {
  if (filter && !isUpworkNotification({ from: email.from, subject: email.subject }, filter)) return null;
  const textSource = email.text?.trim() ? email.text : email.html ? htmlToText(email.html) : "";
  const combined = `${textSource}\n${email.html ?? ""}`;
  const clientName = clientNameFrom(email.subject, textSource);
  const projectTitle = projectTitleFrom(email.subject, textSource);
  return {
    messageId: email.messageId?.trim() || "",
    from: email.from,
    to: email.to,
    subject: email.subject,
    clientName,
    projectTitle,
    greetedName: greetedName(textSource),
    messagePreview: extractMessagePreview(textSource, { clientName, projectTitle }),
    conversationUrl: findUpworkLink(combined),
    receivedAt: email.receivedAt || new Date(0).toISOString(),
  };
}
