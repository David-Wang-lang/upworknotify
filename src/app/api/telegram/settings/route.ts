import { NextResponse } from "next/server";
import { getTelegramChannelId, hasTelegramToken, setTelegramChannelId, setTelegramToken } from "@/db/repositories/settings";
import { guard, parseBody } from "@/lib/http";
import { recordLog } from "@/lib/system-log";
import { telegramSettingsSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  return NextResponse.json({
    channelId: getTelegramChannelId() ?? "",
    botTokenSet: hasTelegramToken(),
  });
}

export async function PUT(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = parseBody(telegramSettingsSchema, body);
  if ("error" in parsed && parsed.error) return parsed.error;
  if (!hasTelegramToken() && !parsed.data.botToken) {
    return NextResponse.json({ error: "Bot token is required the first time you save." }, { status: 400 });
  }
  if (parsed.data.botToken) setTelegramToken(parsed.data.botToken);
  setTelegramChannelId(parsed.data.channelId);
  recordLog({ level: "info", service: "telegram", message: "Saved Telegram settings" });
  return NextResponse.json({ channelId: parsed.data.channelId, botTokenSet: true });
}
