import { NextResponse } from "next/server";
import { getNotification, retryDelivery } from "@/db/repositories/notifications";
import { guard, jsonError } from "@/lib/http";
import { recordLog } from "@/lib/system-log";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const notification = getNotification(id);
  if (!notification) return jsonError("Notification not found.", 404);
  if (notification.deliveryStatus === "sent") return jsonError("This notification was already delivered.");
  const updated = retryDelivery(id);
  if (!updated) return jsonError("Nothing to retry.", 404);
  recordLog({
    level: "info",
    service: "telegram",
    accountId: notification.accountId,
    message: "Manual delivery retry queued",
    metadata: { notificationId: id },
  });
  return NextResponse.json({ ok: true });
}
