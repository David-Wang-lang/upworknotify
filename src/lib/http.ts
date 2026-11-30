import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { AccountError } from "@/services/accounts/account-service";
import { zodMessage } from "@/lib/validation";
import type { z } from "zod";

export async function guard(request: Request) {
  return requireSession(request);
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function readJson(request: Request, limit = 1_500_000) {
  const declared = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(declared) && declared > limit) return { error: jsonError("Payload is too large.", 413) };
  const raw = await request.text();
  if (raw.length > limit) return { error: jsonError("Payload is too large.", 413) };
  try {
    return { data: raw ? (JSON.parse(raw) as unknown) : null };
  } catch {
    return { error: jsonError("Invalid JSON.") };
  }
}

export function parseBody<T extends z.ZodType>(
  schema: T,
  body: unknown,
): { data: z.infer<T>; error?: undefined } | { data?: undefined; error: NextResponse } {
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { error: jsonError(zodMessage(parsed.error)) };
  return { data: parsed.data };
}

export function accountError(error: unknown) {
  if (error instanceof AccountError) return jsonError(error.message, error.status);
  const message = error instanceof Error ? error.message : "Request failed.";
  return jsonError(message, 500);
}
