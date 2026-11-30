import { NextResponse } from "next/server";
import { getDashboardSnapshot } from "@/services/notifications/dashboard";
import { guard } from "@/lib/http";

export async function GET(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  return NextResponse.json(getDashboardSnapshot());
}
