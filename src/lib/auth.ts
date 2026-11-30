import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { findUserById, findUserByUsername } from "@/db/repositories/users";
import { recordLog } from "@/lib/system-log";
import { verifyPassword } from "@/lib/passwords";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions, verifySessionToken } from "@/lib/session";

export async function readSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = verifySessionToken(token);
  if (!session) return null;
  const user = findUserById(session.uid);
  if (!user) return null;
  return { id: user.id, username: user.username };
}

export function assertSameOrigin(request: Request) {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) {
    throw new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }
  if (originHost !== host) {
    throw new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }
}

export async function requireSession(request: Request) {
  try {
    assertSameOrigin(request);
  } catch (error) {
    if (error instanceof Response) return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
    throw error;
  }
  const session = await readSession();
  if (!session) return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  return { session };
}

const attempts = new Map<string, number[]>();

export function allowLoginAttempt(key: string) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const recent = (attempts.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= 10) {
    attempts.set(key, recent);
    return false;
  }
  recent.push(now);
  attempts.set(key, recent);
  return true;
}

export async function login(username: string, password: string) {
  const user = findUserByUsername(username);
  const valid = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !valid) {
    recordLog({ level: "warn", service: "auth", message: "Failed administrator login", metadata: { username } });
    return null;
  }
  recordLog({ level: "info", service: "auth", message: "Administrator logged in", metadata: { username } });
  return { token: createSessionToken(user), user: { id: user.id, username: user.username } };
}

export function applySessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
