import { NextResponse } from "next/server";
import { findUserById, updateUserPassword } from "@/db/repositories/users";
import { getRuntimeSettings, savePlainSettings, SETTING_KEYS } from "@/db/repositories/settings";
import { guard, jsonError, parseBody } from "@/lib/http";
import { verifyPassword, hashPassword } from "@/lib/passwords";
import { recordLog } from "@/lib/system-log";
import { settingsSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  return NextResponse.json({ settings: getRuntimeSettings() });
}

export async function PATCH(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = parseBody(settingsSchema, body);
  if ("error" in parsed && parsed.error) return parsed.error;
  const data = parsed.data;
  const values: Record<string, string> = {};
  if (data.heartbeatDelayedAfterMs !== undefined) {
    values[SETTING_KEYS.heartbeatDelayedAfterMs] = String(data.heartbeatDelayedAfterMs);
  }
  if (data.heartbeatOfflineAfterMs !== undefined) {
    values[SETTING_KEYS.heartbeatOfflineAfterMs] = String(data.heartbeatOfflineAfterMs);
  }
  if (
    data.heartbeatOfflineAfterMs !== undefined &&
    data.heartbeatDelayedAfterMs !== undefined &&
    data.heartbeatOfflineAfterMs <= data.heartbeatDelayedAfterMs
  ) {
    return jsonError("The offline threshold must be longer than the delayed threshold.");
  }
  if (data.maxDeliveryAttempts !== undefined) values[SETTING_KEYS.maxDeliveryAttempts] = String(data.maxDeliveryAttempts);
  if (data.logRetentionDays !== undefined) values[SETTING_KEYS.logRetentionDays] = String(data.logRetentionDays);
  if (data.notificationRetentionDays !== undefined) {
    values[SETTING_KEYS.notificationRetentionDays] = String(data.notificationRetentionDays);
  }
  if (data.previewRetentionDays !== undefined) values[SETTING_KEYS.previewRetentionDays] = String(data.previewRetentionDays);
  if (data.previewMaxChars !== undefined) values[SETTING_KEYS.previewMaxChars] = String(data.previewMaxChars);
  if (data.senderDomains) values[SETTING_KEYS.senderDomains] = JSON.stringify(data.senderDomains);
  if (data.subjectIncludes) values[SETTING_KEYS.subjectIncludes] = JSON.stringify(data.subjectIncludes);
  if (Object.keys(values).length) savePlainSettings(values);

  if (data.newPassword) {
    if (!data.currentPassword) return jsonError("Enter the current password.");
    const user = findUserById(auth.session.id);
    if (!user || !(await verifyPassword(data.currentPassword, user.passwordHash))) {
      return jsonError("Current password is incorrect.", 401);
    }
    updateUserPassword(user.id, await hashPassword(data.newPassword));
    recordLog({ level: "info", service: "auth", message: "Administrator password changed" });
  }

  recordLog({ level: "info", service: "settings", message: "Updated application settings" });
  return NextResponse.json({ settings: getRuntimeSettings() });
}
