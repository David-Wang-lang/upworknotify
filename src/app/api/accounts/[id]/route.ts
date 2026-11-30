import { NextResponse } from "next/server";
import { accountSchema } from "@/lib/validation";
import { accountError, guard, parseBody } from "@/lib/http";
import { getPublicAccount, removeManagedAccount, updateManagedAccount } from "@/services/accounts/account-service";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const account = getPublicAccount(id);
  if (!account) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  return NextResponse.json({ account });
}

export async function PATCH(request: Request, context: Context) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = parseBody(accountSchema.partial(), body);
  if ("error" in parsed && parsed.error) return parsed.error;
  try {
    const account = updateManagedAccount(id, parsed.data);
    return NextResponse.json({ account });
  } catch (error) {
    return accountError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  try {
    removeManagedAccount(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return accountError(error);
  }
}
