import { and, desc, eq, gte, like, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, notificationDeliveries, notifications } from "@/db/schema";
import { nowIso } from "@/lib/time";
import type { DeliveryStatus } from "@/types";

export function isUniqueError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  return code === "SQLITE_CONSTRAINT_UNIQUE" || code === "SQLITE_CONSTRAINT_PRIMARYKEY";
}

export type NewNotification = {
  id: string;
  accountId: string;
  gmailMessageId: string;
  emailMessageId: string | null;
  fromAddress: string | null;
  toAddress: string | null;
  subject: string | null;
  clientName: string | null;
  projectTitle: string | null;
  greetedName: string | null;
  messagePreview: string | null;
  conversationUrl: string | null;
  receivedAt: string;
  detectedAt: string;
  isTest: boolean;
  deliveryId: string;
  channelId: string | null;
};

export function persistUpworkNotification(input: NewNotification): "created" | "duplicate" {
  const timestamp = nowIso();
  try {
    getDb().transaction((tx) => {
      tx.insert(notifications)
        .values({
          id: input.id,
          accountId: input.accountId,
          gmailMessageId: input.gmailMessageId,
          emailMessageId: input.emailMessageId,
          fromAddress: input.fromAddress,
          toAddress: input.toAddress,
          subject: input.subject,
          clientName: input.clientName,
          projectTitle: input.projectTitle,
          greetedName: input.greetedName,
          messagePreview: input.messagePreview,
          conversationUrl: input.conversationUrl,
          receivedAt: input.receivedAt,
          detectedAt: input.detectedAt,
          isTest: input.isTest,
          createdAt: timestamp,
        })
        .run();
      tx.insert(notificationDeliveries)
        .values({
          id: input.deliveryId,
          notificationId: input.id,
          channelId: input.channelId,
          status: "pending",
          attempts: 0,
          nextRetryAt: timestamp,
          createdAt: timestamp,
        })
        .run();
      if (!input.isTest) {
        tx.update(accounts)
          .set({ lastNotificationAt: input.receivedAt, updatedAt: timestamp })
          .where(eq(accounts.id, input.accountId))
          .run();
      }
    });
    return "created";
  } catch (error) {
    if (!isUniqueError(error)) throw error;
    return "duplicate";
  }
}

export type NotificationQuery = {
  accountId?: string;
  status?: DeliveryStatus;
  from?: string;
  to?: string;
  q?: string;
  page: number;
  pageSize: number;
};

function filters(query: NotificationQuery) {
  const conditions = [];
  if (query.accountId) conditions.push(eq(notifications.accountId, query.accountId));
  if (query.status) conditions.push(eq(notificationDeliveries.status, query.status));
  if (query.from) conditions.push(gte(notifications.receivedAt, query.from));
  if (query.to) conditions.push(lte(notifications.receivedAt, query.to));
  if (query.q) {
    const pattern = `%${query.q.replace(/[%_]/g, "")}%`;
    conditions.push(
      or(
        like(notifications.subject, pattern),
        like(notifications.clientName, pattern),
        like(notifications.projectTitle, pattern),
        like(notifications.messagePreview, pattern),
        like(accounts.profileName, pattern),
      ),
    );
  }
  return conditions.length ? and(...conditions) : undefined;
}

const selection = {
  id: notifications.id,
  accountId: notifications.accountId,
  profileName: accounts.profileName,
  gmailAddress: accounts.gmailAddress,
  subject: notifications.subject,
  clientName: notifications.clientName,
  projectTitle: notifications.projectTitle,
  greetedName: notifications.greetedName,
  messagePreview: notifications.messagePreview,
  conversationUrl: notifications.conversationUrl,
  isTest: notifications.isTest,
  fromAddress: notifications.fromAddress,
  toAddress: notifications.toAddress,
  receivedAt: notifications.receivedAt,
  detectedAt: notifications.detectedAt,
  createdAt: notifications.createdAt,
  deliveryId: notificationDeliveries.id,
  deliveryStatus: notificationDeliveries.status,
  attempts: notificationDeliveries.attempts,
  deliveredAt: notificationDeliveries.deliveredAt,
  lastError: notificationDeliveries.lastError,
  telegramMessageId: notificationDeliveries.telegramMessageId,
  channelId: notificationDeliveries.channelId,
};

function baseQuery() {
  return getDb()
    .select(selection)
    .from(notifications)
    .innerJoin(accounts, eq(accounts.id, notifications.accountId))
    .leftJoin(notificationDeliveries, eq(notificationDeliveries.notificationId, notifications.id));
}

export function listNotifications(query: NotificationQuery) {
  const where = filters(query);
  const rows = baseQuery()
    .where(where)
    .orderBy(desc(notifications.receivedAt))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)
    .all();
  const total = getDb()
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .innerJoin(accounts, eq(accounts.id, notifications.accountId))
    .leftJoin(notificationDeliveries, eq(notificationDeliveries.notificationId, notifications.id))
    .where(where)
    .get();
  return { rows, total: Number(total?.count ?? 0) };
}

export function getNotification(id: string) {
  return baseQuery().where(eq(notifications.id, id)).get();
}

export function listRecentNotifications(limit: number) {
  return baseQuery().orderBy(desc(notifications.receivedAt)).limit(limit).all();
}

export function notificationsSince(iso: string) {
  return getDb()
    .select({ receivedAt: notifications.receivedAt })
    .from(notifications)
    .where(gte(notifications.receivedAt, iso))
    .all();
}

export function countNotificationsSince(iso: string) {
  const row = getDb()
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(gte(notifications.receivedAt, iso))
    .get();
  return Number(row?.count ?? 0);
}

export function getDelivery(notificationId: string) {
  return getDb()
    .select()
    .from(notificationDeliveries)
    .where(eq(notificationDeliveries.notificationId, notificationId))
    .get();
}

export function retryDelivery(notificationId: string) {
  const timestamp = nowIso();
  const result = getDb()
    .update(notificationDeliveries)
    .set({
      status: "pending",
      attempts: 0,
      nextRetryAt: timestamp,
      leaseExpiresAt: null,
      lastError: null,
    })
    .where(eq(notificationDeliveries.notificationId, notificationId))
    .run();
  return result.changes > 0;
}

export type DueDelivery = {
  deliveryId: string;
  notificationId: string;
  channelId: string | null;
  status: string;
  attempts: number;
  accountId: string;
  profileName: string;
  gmailAddress: string;
  accountChannelId: string | null;
  subject: string | null;
  clientName: string | null;
  projectTitle: string | null;
  greetedName: string | null;
  messagePreview: string | null;
  conversationUrl: string | null;
  receivedAt: string;
  isTest: boolean;
};

export function releaseExpiredLeases(now: string) {
  getDb()
    .update(notificationDeliveries)
    .set({ status: "retrying", leaseExpiresAt: null, nextRetryAt: now })
    .where(
      and(eq(notificationDeliveries.status, "processing"), lte(notificationDeliveries.leaseExpiresAt, now)),
    )
    .run();
}

export function listDueDeliveries(now: string, limit: number): DueDelivery[] {
  return getDb()
    .select({
      deliveryId: notificationDeliveries.id,
      notificationId: notifications.id,
      channelId: notificationDeliveries.channelId,
      status: notificationDeliveries.status,
      attempts: notificationDeliveries.attempts,
      accountId: accounts.id,
      profileName: accounts.profileName,
      gmailAddress: accounts.gmailAddress,
      accountChannelId: accounts.telegramChannelId,
      subject: notifications.subject,
      clientName: notifications.clientName,
      projectTitle: notifications.projectTitle,
      greetedName: notifications.greetedName,
      messagePreview: notifications.messagePreview,
      conversationUrl: notifications.conversationUrl,
      receivedAt: notifications.receivedAt,
      isTest: notifications.isTest,
    })
    .from(notificationDeliveries)
    .innerJoin(notifications, eq(notifications.id, notificationDeliveries.notificationId))
    .innerJoin(accounts, eq(accounts.id, notifications.accountId))
    .where(
      and(
        or(eq(notificationDeliveries.status, "pending"), eq(notificationDeliveries.status, "retrying")),
        lte(notificationDeliveries.nextRetryAt, now),
      ),
    )
    .orderBy(notificationDeliveries.createdAt)
    .limit(limit)
    .all();
}

export function claimDelivery(id: string, leaseExpiresAt: string) {
  const result = getDb()
    .update(notificationDeliveries)
    .set({ status: "processing", leaseExpiresAt })
    .where(
      and(
        eq(notificationDeliveries.id, id),
        or(eq(notificationDeliveries.status, "pending"), eq(notificationDeliveries.status, "retrying")),
      ),
    )
    .run();
  return result.changes > 0;
}

export function markDeliverySent(id: string, telegramMessageId: string, attempts: number) {
  const timestamp = nowIso();
  getDb()
    .update(notificationDeliveries)
    .set({
      status: "sent",
      telegramMessageId,
      attempts,
      deliveredAt: timestamp,
      leaseExpiresAt: null,
      lastError: null,
    })
    .where(eq(notificationDeliveries.id, id))
    .run();
}

export function markDeliveryRetry(input: {
  id: string;
  attempts: number;
  nextRetryAt: string;
  lastError: string;
  channelId?: string | null;
}) {
  getDb()
    .update(notificationDeliveries)
    .set({
      status: "retrying",
      attempts: input.attempts,
      nextRetryAt: input.nextRetryAt,
      lastError: input.lastError,
      leaseExpiresAt: null,
      channelId: input.channelId,
    })
    .where(eq(notificationDeliveries.id, input.id))
    .run();
}

export function markDeliveryFailed(id: string, attempts: number, lastError: string) {
  getDb()
    .update(notificationDeliveries)
    .set({ status: "failed", attempts, lastError, leaseExpiresAt: null })
    .where(eq(notificationDeliveries.id, id))
    .run();
}

export function countDeliveriesSince(iso: string, status: DeliveryStatus) {
  const row = getDb()
    .select({ count: sql<number>`count(*)` })
    .from(notificationDeliveries)
    .where(and(eq(notificationDeliveries.status, status), gte(notificationDeliveries.createdAt, iso)))
    .get();
  return Number(row?.count ?? 0);
}

export function sentLatenciesSince(iso: string) {
  return getDb()
    .select({
      receivedAt: notifications.receivedAt,
      deliveredAt: notificationDeliveries.deliveredAt,
    })
    .from(notificationDeliveries)
    .innerJoin(notifications, eq(notifications.id, notificationDeliveries.notificationId))
    .where(and(eq(notificationDeliveries.status, "sent"), gte(notificationDeliveries.deliveredAt, iso)))
    .all();
}

export function deleteNotificationsBefore(iso: string) {
  getDb().delete(notifications).where(lte(notifications.createdAt, iso)).run();
}

export function clearPreviewsBefore(iso: string) {
  getDb()
    .update(notifications)
    .set({ messagePreview: null })
    .where(lte(notifications.createdAt, iso))
    .run();
}
