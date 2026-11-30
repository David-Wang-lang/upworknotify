import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { workerStatus } from "@/db/schema";
import { getConfig } from "@/lib/config";

export const WORKER_ID = "primary";

export function upsertHeartbeat(status: "online" | "offline", startedAt: string, heartbeatAt: string) {
  getDb()
    .insert(workerStatus)
    .values({ workerId: WORKER_ID, status, heartbeatAt, startedAt })
    .onConflictDoUpdate({
      target: workerStatus.workerId,
      set: { status, heartbeatAt, startedAt },
    })
    .run();
}

export function getWorkerStatus() {
  const row = getDb().select().from(workerStatus).where(eq(workerStatus.workerId, WORKER_ID)).get();
  if (!row) return { status: "offline" as const, heartbeatAt: null, startedAt: null };
  const age = Date.now() - new Date(row.heartbeatAt).getTime();
  const online = row.status === "online" && age < getConfig().workerHeartbeatIntervalMs * 3;
  return {
    status: online ? ("online" as const) : ("offline" as const),
    heartbeatAt: row.heartbeatAt,
    startedAt: row.startedAt,
  };
}

export function latestWorkerHeartbeat() {
  return getDb().select().from(workerStatus).orderBy(desc(workerStatus.heartbeatAt)).limit(1).get() ?? null;
}
