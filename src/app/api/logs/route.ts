import { NextResponse } from "next/server";
import { listLogs } from "@/db/repositories/logs";
import { guard } from "@/lib/http";

export async function GET(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") || 50)));
  const result = listLogs({
    level: url.searchParams.get("level") || undefined,
    service: url.searchParams.get("service") || undefined,
    q: url.searchParams.get("q") || undefined,
    page,
    pageSize,
  });
  return NextResponse.json({ ...result, page, pageSize });
}
