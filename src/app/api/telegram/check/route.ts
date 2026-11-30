import { NextResponse } from "next/server";
import { getTelegramChannelId, getTelegramToken } from "@/db/repositories/settings";
import { guard, jsonError } from "@/lib/http";
import { recordLog } from "@/lib/system-log";
import { checkTelegramSetup } from "@/services/telegram/telegram-client";

export async function POST(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const token = getTelegramToken();
  const channelId = getTelegramChannelId();
  if (!token || !channelId) return jsonError("Save a bot token and destination channel first.");
  const result = await checkTelegramSetup(token, channelId);
  recordLog({
    level: result.ok ? "info" : "warn",
    service: "telegram",
    message: result.ok ? "Telegram setup check passed" : "Telegram setup check failed",
    metadata: result.ok ? { botUsername: result.botUsername, chatTitle: result.chatTitle } : { error: result.error },
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
