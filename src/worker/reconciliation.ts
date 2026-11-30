import { deleteLogsBefore } from "@/db/repositories/logs";
import { clearPreviewsBefore, deleteNotificationsBefore } from "@/db/repositories/notifications";
import { getRuntimeSettings } from "@/db/repositories/settings";
import { recordLog } from "@/lib/system-log";
import { errorText } from "@/lib/errors";

function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export async function runMaintenance() {
  const settings = getRuntimeSettings();
  deleteLogsBefore(daysAgo(settings.logRetentionDays));
  clearPreviewsBefore(daysAgo(settings.previewRetentionDays));
  deleteNotificationsBefore(daysAgo(settings.notificationRetentionDays));
}

export function startMaintenance() {
  const timer = setInterval(() => {
    runMaintenance().catch((error: unknown) => {
      recordLog({
        level: "error",
        service: "worker",
        message: "Retention cleanup failed",
        metadata: { error: errorText(error) },
      });
    });
  }, 60 * 60 * 1000);
  void runMaintenance().catch(() => undefined);
  return () => clearInterval(timer);
}
