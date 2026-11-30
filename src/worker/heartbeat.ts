import { getConfig } from "@/lib/config";
import { recordLog } from "@/lib/system-log";
import { nowIso } from "@/lib/time";
import { upsertHeartbeat } from "@/db/repositories/worker";

export function startHeartbeat() {
  const startedAt = nowIso();
  const beat = () => upsertHeartbeat("online", startedAt, nowIso());
  beat();
  const timer = setInterval(beat, getConfig().workerHeartbeatIntervalMs);
  return () => {
    clearInterval(timer);
    upsertHeartbeat("offline", startedAt, nowIso());
    recordLog({ level: "info", service: "worker", message: "Worker stopped" });
  };
}
