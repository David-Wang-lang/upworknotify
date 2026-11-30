import { NextResponse } from "next/server";
import { getNotification } from "@/db/repositories/notifications";
import { guard, jsonError } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const notification = getNotification(id);
  if (!notification) return jsonError("Notification not found.", 404);
  return NextResponse.json({ notification });
}
