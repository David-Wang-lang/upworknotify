import { escapeHtml, formatTelegramMessage } from "@/services/telegram/message-formatter";
import type { ParsedUpworkEmail } from "@/types";

export function sampleUpworkEmail(): ParsedUpworkEmail {
  return {
    messageId: "sample-message",
    from: "Upwork Notifications <noreply@email.upwork.com>",
    to: "account@example.com",
    subject: "John Smith sent you a message",
    clientName: "John Smith",
    projectTitle: "Senior Full Stack Developer",
    greetedName: "Alex",
    messagePreview:
      "Hi Alex, thanks for your proposal. I'd like to schedule a quick interview to discuss our project.",
    conversationUrl: "https://www.upwork.com/ab/messages/rooms/sample",
    receivedAt: new Date().toISOString(),
  };
}

export function sampleTelegramText(input: { profileName: string; gmailAddress: string; previewMaxChars?: number }) {
  return formatTelegramMessage({
    profileName: input.profileName,
    gmailAddress: input.gmailAddress,
    test: true,
    email: sampleUpworkEmail(),
    previewMaxChars: input.previewMaxChars,
  });
}

export { escapeHtml };
