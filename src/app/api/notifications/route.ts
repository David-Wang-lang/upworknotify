import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/http";
import { localDayEndIso, localDayStartIso } from "@/lib/time";
import { listNotifications } from "@/db/repositories/notifications";
import type { DeliveryStatus } from "@/types";

const STATUSES = new Set(["pending", "processing", "sent", "retrying", "failed"]);

export async function GET(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || undefined;
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") || 20)));
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (status && !STATUSES.has(status)) return jsonError("Unknown delivery status.");
  const result = listNotifications({
    accountId: url.searchParams.get("accountId") || undefined,
    status: status as DeliveryStatus | undefined,
    from: from ? localDayStartIso(from) : undefined,
    to: to ? localDayEndIso(to) : undefined,
    q: url.searchParams.get("q") || undefined,
    page: Number.isFinite(page) ? page : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 20,
  });
  return NextResponse.json({ ...result, page, pageSize });
}
