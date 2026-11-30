import { NextResponse } from "next/server";
import { accountSchema } from "@/lib/validation";
import { accountError, guard, parseBody } from "@/lib/http";
import { createManagedAccount, listPublicAccounts } from "@/services/accounts/account-service";

export async function GET(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  return NextResponse.json({ accounts: listPublicAccounts() });
}

export async function POST(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = parseBody(accountSchema, body);
  if ("error" in parsed && parsed.error) return parsed.error;
  try {
    const created = createManagedAccount(parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return accountError(error);
  }
}
