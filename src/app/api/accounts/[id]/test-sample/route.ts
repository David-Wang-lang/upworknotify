import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/http";
import { errorText } from "@/lib/errors";
import { sendAccountSample, TelegramActionError } from "@/services/telegram/test-actions";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  try {
    return NextResponse.json(await sendAccountSample(id));
  } catch (error) {
    if (error instanceof TelegramActionError) return jsonError(error.message, error.status);
    return jsonError(errorText(error), 400);
  }
}
