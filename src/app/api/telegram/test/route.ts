import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/http";
import { findAccount } from "@/db/repositories/accounts";
import { errorText } from "@/lib/errors";
import { sendSample, TelegramActionError } from "@/services/telegram/test-actions";

export async function POST(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const body = (await request.json().catch(() => ({}))) as { mode?: string; accountId?: string };
  try {
    if (body.mode === "latest") {
      return jsonError("Test latest runs inside the Google Apps Script for that Gmail account.", 400);
    }
    const account = body.accountId ? findAccount(body.accountId) : null;
    if (body.accountId && !account) return jsonError("Account not found.", 404);
    return NextResponse.json(
      await sendSample({
        accountId: account?.id,
        profileName: account?.profileName ?? "Sample profile",
        gmailAddress: account?.gmailAddress ?? "sample@example.com",
        channelId: account?.telegramChannelId ?? null,
      }),
    );
  } catch (error) {
    if (error instanceof TelegramActionError) return jsonError(error.message, error.status);
    return jsonError(errorText(error), 400);
  }
}
