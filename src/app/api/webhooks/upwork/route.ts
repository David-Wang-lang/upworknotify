import { NextResponse } from "next/server";
import { jsonError, parseBody, readJson } from "@/lib/http";
import { webhookEmailSchema } from "@/lib/validation";
import { authorizeWebhook, ingestUpworkWebhook, readAccountId } from "@/services/webhooks/upwork-webhook";

export async function POST(request: Request) {
  const body = await readJson(request);
  if ("error" in body && body.error) return body.error;
  const accountId = readAccountId(body.data);
  if (!accountId) return jsonError("Account ID is required.");
  const auth = authorizeWebhook(request, accountId);
  if ("error" in auth) return jsonError(auth.error, auth.status);
  const parsed = parseBody(webhookEmailSchema, body.data);
  if ("error" in parsed && parsed.error) return parsed.error;
  const result = ingestUpworkWebhook(auth.account.id, parsed.data);
  return NextResponse.json(result.body, { status: result.status });
}
