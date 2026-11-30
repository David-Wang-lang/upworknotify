import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { guard } from "@/lib/http";
import { recordLog } from "@/lib/system-log";

export async function POST(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  recordLog({ level: "info", service: "auth", message: "Administrator logged out", metadata: { username: auth.session.username } });
  return clearSessionCookie(NextResponse.json({ ok: true }));
}
