import { and, desc, eq, like, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { systemLogs } from "@/db/schema";
import { nowIso } from "@/lib/time";

export type LogLevel = "debug" | "info" | "warn" | "error";

export function insertLog(input: {
  id: string;
  level: LogLevel;
  service: string;
  accountId?: string | null;
  message: string;
  metadata?: string | null;
}) {
  getDb()
    .insert(systemLogs)
    .values({
      id: input.id,
      level: input.level,
      service: input.service,
      accountId: input.accountId ?? null,
      message: input.message,
      metadata: input.metadata ?? null,
      createdAt: nowIso(),
    })
    .run();
}

export function listLogs(query: { level?: string; service?: string; q?: string; page: number; pageSize: number }) {
  const conditions = [];
  if (query.level) conditions.push(eq(systemLogs.level, query.level));
  if (query.service) conditions.push(eq(systemLogs.service, query.service));
  if (query.q) {
    const pattern = `%${query.q.replace(/[%_]/g, "")}%`;
    conditions.push(or(like(systemLogs.message, pattern), like(systemLogs.service, pattern)));
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const rows = getDb()
    .select()
    .from(systemLogs)
    .where(where)
    .orderBy(desc(systemLogs.createdAt))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)
    .all();
  const total = getDb()
    .select({ count: sql<number>`count(*)` })
    .from(systemLogs)
    .where(where)
    .get();
  return { rows, total: Number(total?.count ?? 0) };
}

export function latestLogTime() {
  return getDb().select({ createdAt: systemLogs.createdAt }).from(systemLogs).orderBy(desc(systemLogs.createdAt)).limit(1).get()
    ?.createdAt ?? null;
}

export function deleteLogsBefore(iso: string) {
  getDb().delete(systemLogs).where(lte(systemLogs.createdAt, iso)).run();
}
