import { NextResponse } from "next/server";
import { findAccount } from "@/db/repositories/accounts";
import { accountError, guard, jsonError, parseBody } from "@/lib/http";
import { apiKeyMatches } from "@/lib/api-key";
import { scriptRequestSchema } from "@/lib/validation";
import { renderAppsScript } from "@/services/apps-script/render";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = parseBody(scriptRequestSchema, body);
  if ("error" in parsed && parsed.error) return parsed.error;
  try {
    const account = findAccount(id);
    if (!account) return jsonError("Account not found.", 404);
    if (!apiKeyMatches(parsed.data.apiKey, account.apiKeyHash)) {
      return jsonError("That API key does not match this account.", 401);
    }
    const rendered = renderAppsScript({ accountId: account.id, apiKey: parsed.data.apiKey });
    return NextResponse.json(rendered);
  } catch (error) {
    return accountError(error);
  }
}
