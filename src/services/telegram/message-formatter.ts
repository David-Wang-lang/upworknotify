import { formatClock, formatShortClock } from "@/lib/time";
import { isSafeUpworkUrl } from "@/services/upwork/email-parser";

const TELEGRAM_LIMIT = 4000;

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function line(label: string, value: string | null) {
  if (!value) return null;
  return `${label}: ${escapeHtml(value)}`;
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
  const received = formatClock(input.email.receivedAt);
  const short = formatShortClock(input.email.receivedAt);
  const url = input.email.conversationUrl && isSafeUpworkUrl(input.email.conversationUrl) ? input.email.conversationUrl : null;
  const parts = [
    input.test ? "<b>TEST · Upwork Notifications</b>" : "<b>Upwork Notifications</b>",
    "",
    "💬 New Upwork Message",
    "",
    `👤 Account: ${escapeHtml(input.profileName)}`,
    "",
    `📧 Email: ${escapeHtml(input.gmailAddress)}`,
    "",
    line("Client", input.email.clientName),
    line("Project", input.email.projectTitle),
    line("Title", input.email.subject),
    line("To whom", input.email.greetedName),
  ].filter((part): part is string => part !== null);

  let preview = input.email.messagePreview?.trim() ?? "";
  const maxPreview = input.previewMaxChars ?? 700;
  if (preview.length > maxPreview) preview = `${preview.slice(0, maxPreview - 1)}…`;

  if (preview) {
    parts.push("", "Message:", "", escapeHtml(preview));
  }
  if (received) parts.push("", `Received: ${escapeHtml(received)}`);
  if (url) parts.push("", `<a href="${escapeHtml(url)}">View on Upwork</a>`);
  if (short) parts.push("", escapeHtml(short));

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
