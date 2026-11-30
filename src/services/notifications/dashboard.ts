import { listAccounts, toPublicAccount } from "@/db/repositories/accounts";
import { listRecentNotifications, countNotificationsSince, sentLatenciesSince } from "@/db/repositories/notifications";
import { getDb } from "@/db";
import { notificationDeliveries, notifications } from "@/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import { latestLogTime } from "@/db/repositories/logs";
import { getWorkerStatus } from "@/db/repositories/worker";
import { startOfTodayIso } from "@/lib/time";

export function getDashboardSnapshot() {
  const today = startOfTodayIso();
  const accounts = listAccounts().map(toPublicAccount);
  const recent = listRecentNotifications(8);
  const latencies = sentLatenciesSince(today)
    .map((row) => {
      if (!row.deliveredAt) return null;
      const value = new Date(row.deliveredAt).getTime() - new Date(row.receivedAt).getTime();
      return value >= 0 ? value : null;
    })
    .filter((value): value is number => value !== null);
  const failedToday = getDb()
    .select({ count: sql<number>`count(*)` })
    .from(notificationDeliveries)
    .innerJoin(notifications, eq(notifications.id, notificationDeliveries.notificationId))
    .where(and(eq(notificationDeliveries.status, "failed"), gte(notifications.receivedAt, today)))
    .get();
  const since = new Date();
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);
  const activityRows = getDb()
    .select({ receivedAt: notifications.receivedAt })
    .from(notifications)
    .where(gte(notifications.receivedAt, since.toISOString()))
    .all();
  const activity = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(since);
    day.setDate(since.getDate() + index);
    const key = day.toLocaleDateString("en-CA");
    const count = activityRows.filter((row) => new Date(row.receivedAt).toLocaleDateString("en-CA") === key).length;
    return { date: key, count };
  });

  return {
    totalAccounts: accounts.length,
    active: accounts.filter((account) => account.healthStatus === "active").length,
    pendingSetup: accounts.filter((account) => account.healthStatus === "pending_setup").length,
    attention: accounts.filter((account) => ["delayed", "offline", "error"].includes(account.healthStatus)).length,
    disabled: accounts.filter((account) => account.healthStatus === "disabled").length,
    messagesToday: countNotificationsSince(today),
    deliveredToday: latencies.length,
    failedToday: Number(failedToday?.count ?? 0),
    averageLatencyMs: latencies.length ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length) : null,
    worker: getWorkerStatus(),
    accounts,
    recent,
    activity,
    latestNotificationAt: recent[0]?.receivedAt ?? null,
    latestLogAt: latestLogTime(),
  };
}
