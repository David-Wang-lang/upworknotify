import { getRuntimeSettings, getTelegramChannelId, getTelegramToken } from "@/db/repositories/settings";
import {
  claimDelivery,
  listDueDeliveries,
  markDeliveryFailed,
  markDeliveryRetry,
  markDeliverySent,
  releaseExpiredLeases,
  type DueDelivery,
} from "@/db/repositories/notifications";
import { recordLog } from "@/lib/system-log";
import { nowIso } from "@/lib/time";
import { retryDelayMs } from "@/lib/errors";
import { formatTelegramMessage } from "@/services/telegram/message-formatter";
import { sendTelegramMessage } from "@/services/telegram/telegram-client";

let wake: (() => void) | null = null;

export function wakeDelivery() {
  wake?.();
}

export function waitForDelivery(ms: number) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      if (wake) wake = null;
      resolve();
    }, ms);
    wake = () => {
      clearTimeout(timer);
      wake = null;
      resolve();
    };
  });
}

async function deliverOne(job: DueDelivery) {
  const lease = new Date(Date.now() + 30_000).toISOString();
  if (!claimDelivery(job.deliveryId, lease)) return;

  const runtime = getRuntimeSettings();
  const token = getTelegramToken();
  const channelId = job.channelId || job.accountChannelId || getTelegramChannelId();
  if (!token || !channelId) {
    markDeliveryRetry({
      id: job.deliveryId,
      attempts: job.attempts,
      nextRetryAt: new Date(Date.now() + 15_000).toISOString(),
      lastError: "Telegram bot token or destination channel is not configured.",
      channelId,
    });
    return;
  }

  const text = formatTelegramMessage({
    profileName: job.profileName,
    gmailAddress: job.gmailAddress,
    test: job.isTest,
    previewMaxChars: runtime.previewMaxChars,
    email: {
      clientName: job.clientName,
      projectTitle: job.projectTitle,
      subject: job.subject,
      greetedName: job.greetedName,
      messagePreview: job.messagePreview,
      conversationUrl: job.conversationUrl,
      receivedAt: job.receivedAt,
    },
  });
  const result = await sendTelegramMessage(token, channelId, text);
  const attempts = job.attempts + 1;

  if (result.ok && result.messageId) {
    markDeliverySent(job.deliveryId, result.messageId, attempts);
    recordLog({
      level: "info",
      service: "telegram",
      accountId: job.accountId,
      message: "Delivered an Upwork notification to Telegram",
      metadata: { notificationId: job.notificationId, telegramMessageId: result.messageId },
    });
    return;
  }

  const permanent = result.permanent || attempts >= runtime.maxDeliveryAttempts;
  if (permanent) {
    markDeliveryFailed(job.deliveryId, attempts, result.description);
    recordLog({
      level: "error",
      service: "telegram",
      accountId: job.accountId,
      message: "Telegram delivery failed",
      metadata: { notificationId: job.notificationId, error: result.description, status: result.status },
    });
    return;
  }

  const delay = retryDelayMs(attempts, result.retryAfterSeconds);
  markDeliveryRetry({
    id: job.deliveryId,
    attempts,
    nextRetryAt: new Date(Date.now() + delay).toISOString(),
    lastError: result.description,
    channelId,
  });
  recordLog({
    level: "warn",
    service: "telegram",
    accountId: job.accountId,
    message: "Telegram delivery will be retried",
    metadata: { notificationId: job.notificationId, delayMs: delay, error: result.description },
  });
}

export async function processDueDeliveries() {
  const now = nowIso();
  releaseExpiredLeases(now);
  const due = listDueDeliveries(now, 20);
  for (const job of due) {
    await deliverOne(job);
  }
}
