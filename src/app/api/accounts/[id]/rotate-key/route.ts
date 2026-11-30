import { NextResponse } from "next/server";
import { accountError, guard } from "@/lib/http";
import { rotateAccountApiKey } from "@/services/accounts/account-service";
import { renderAppsScript } from "@/services/apps-script/render";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  try {
    const rotated = rotateAccountApiKey(id);
    const rendered = renderAppsScript({ accountId: rotated.account.id, apiKey: rotated.apiKey });
    return NextResponse.json({ ...rotated, ...rendered });
  } catch (error) {
    return accountError(error);
  }
}
