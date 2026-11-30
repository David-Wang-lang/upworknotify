import { NextResponse } from "next/server";
import { allowLoginAttempt, applySessionCookie, login } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/http";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowLoginAttempt(ip)) return jsonError("Too many login attempts. Try again later.", 429);
  const body = await request.json().catch(() => null);
  const parsed = parseBody(loginSchema, body);
  if ("error" in parsed && parsed.error) return parsed.error;
  const result = await login(parsed.data.username, parsed.data.password);
  if (!result) return jsonError("Invalid username or password.", 401);
  return applySessionCookie(NextResponse.json({ user: result.user }), result.token);
}
