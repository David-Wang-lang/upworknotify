import { findAccount } from "@/db/repositories/accounts";
import { getRuntimeSettings, getTelegramChannelId, getTelegramToken } from "@/db/repositories/settings";
import { recordLog } from "@/lib/system-log";
import { sampleTelegramText } from "@/services/telegram/sample";
import { sendTelegramMessage } from "@/services/telegram/telegram-client";

export class TelegramActionError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function destination(accountChannel: string | null) {
  const token = getTelegramToken();
  const channelId = accountChannel || getTelegramChannelId();
  if (!token || !channelId) {
    throw new TelegramActionError("Save a Telegram bot token and destination channel first.", 400);
  }
  return { token, channelId };
}

export async function sendSample(input: { accountId?: string; profileName: string; gmailAddress: string; channelId: string | null }) {
  const { token, channelId } = destination(input.channelId);
  const text = sampleTelegramText({
    profileName: input.profileName,
    gmailAddress: input.gmailAddress,
    previewMaxChars: getRuntimeSettings().previewMaxChars,
  });
  const result = await sendTelegramMessage(token, channelId, text);
  if (!result.ok) throw new TelegramActionError(result.description, 502);
  recordLog({
    level: "info",
    service: "telegram",
    accountId: input.accountId,
    message: "Sent a sample notification",
  });
  return { ok: true, telegramMessageId: result.messageId };
}

export async function sendAccountSample(accountId: string) {
  const account = findAccount(accountId);
  if (!account) throw new TelegramActionError("Account not found.", 404);
  return sendSample({
    accountId: account.id,
    profileName: account.profileName,
    gmailAddress: account.gmailAddress,
    channelId: account.telegramChannelId,
  });
}
