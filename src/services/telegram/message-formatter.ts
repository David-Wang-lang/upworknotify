import { formatShortClock } from "@/lib/time";
import { clientMessage, isSafeUpworkUrl } from "@/services/upwork/email-parser";

const TELEGRAM_LIMIT = 4000;

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function tidy(value: string | null) {
  if (!value) return null;
  const cleaned = value
    .replace(/[\u00ad\u200b\u200c\u200d\u2060\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\s(]+$/g, "");
  return cleaned || null;
}

function field(label: string, value: string | null) {
  if (!value) return null;
  return `<b>${label}:</b> ${escapeHtml(value)}`;
}

export function formatTelegramMessage(input: {
  profileName: string;
  gmailAddress: string;
  test?: boolean;
  email: {
    clientName: string | null;
    projectTitle: string | null;
    subject: string | null;
    greetedName: string | null;
    messagePreview: string | null;
    conversationUrl: string | null;
    receivedAt: string;
  };
  previewMaxChars?: number;
}) {
  const clientName = tidy(input.email.clientName);
  const projectTitle = tidy(input.email.projectTitle);
  const received = formatShortClock(input.email.receivedAt);
  const url = input.email.conversationUrl && isSafeUpworkUrl(input.email.conversationUrl) ? input.email.conversationUrl : null;
  const parts = [
    input.test ? "<b>TEST</b>" : null,
    input.test ? "" : null,
    field("Account", input.profileName),
    field("Gmail", input.gmailAddress),
    "",
    field("Client", clientName),
    field("Project", projectTitle),
  ].filter((part): part is string => part !== null);

  while (parts.at(-1) === "") parts.pop();

  let preview = clientMessage(input.email.messagePreview ?? "", { clientName, projectTitle }) ?? "";
  const maxPreview = input.previewMaxChars ?? 500;
  if (preview.length > maxPreview) preview = `${preview.slice(0, maxPreview - 1).trimEnd()}…`;
  if (preview) parts.push("", escapeHtml(preview));

  const footer = [url ? `<a href="${escapeHtml(url)}">View on Upwork</a>` : null, received ? `<b>${escapeHtml(received)}</b>` : null]
    .filter((part): part is string => part !== null)
    .join("  ·  ");
  if (footer) parts.push("", footer);

  const text = parts.join("\n");
  if (text.length <= TELEGRAM_LIMIT) return text;
  const overflow = text.length - TELEGRAM_LIMIT;
  if (preview.length > overflow + 20) {
    preview = `${preview.slice(0, preview.length - overflow - 1)}…`;
    return formatTelegramMessage({
      ...input,
      email: { ...input.email, messagePreview: preview },
      previewMaxChars: preview.length,
    });
  }
  return `${text.slice(0, TELEGRAM_LIMIT - 1)}…`;
}
