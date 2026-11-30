import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  profileName: text("profile_name").notNull(),
  gmailAddress: text("gmail_address").notNull().unique(),
  upworkProfileUrl: text("upwork_profile_url"),
  color: text("color"),
  notes: text("notes"),
  telegramChannelId: text("telegram_channel_id"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  apiKeyHash: text("api_key_hash"),
  apiKeyPrefix: text("api_key_prefix"),
  healthStatus: text("health_status").notNull().default("pending_setup"),
  lastHeartbeatAt: text("last_heartbeat_at"),
  lastNotificationAt: text("last_notification_at"),
  lastError: text("last_error"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    gmailMessageId: text("gmail_message_id"),
    emailMessageId: text("email_message_id"),
    fromAddress: text("from_address"),
    toAddress: text("to_address"),
    subject: text("subject"),
    clientName: text("client_name"),
    projectTitle: text("project_title"),
    greetedName: text("greeted_name"),
    messagePreview: text("message_preview"),
    conversationUrl: text("conversation_url"),
    receivedAt: text("received_at").notNull(),
    detectedAt: text("detected_at").notNull(),
    isTest: integer("is_test", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("notifications_gmail_message_unique").on(table.accountId, table.gmailMessageId),
    index("notifications_account_received_idx").on(table.accountId, table.receivedAt),
    index("notifications_received_idx").on(table.receivedAt),
  ],
);

export const notificationDeliveries = sqliteTable(
  "notification_deliveries",
  {
    id: text("id").primaryKey(),
    notificationId: text("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    channelId: text("channel_id"),
    telegramMessageId: text("telegram_message_id"),
    status: text("status").notNull(),
    attempts: integer("attempts").notNull().default(0),
    nextRetryAt: text("next_retry_at"),
    leaseExpiresAt: text("lease_expires_at"),
    deliveredAt: text("delivered_at"),
    lastError: text("last_error"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("notification_deliveries_status_idx").on(table.status, table.nextRetryAt),
    index("notification_deliveries_notification_idx").on(table.notificationId),
  ],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const systemLogs = sqliteTable(
  "system_logs",
  {
    id: text("id").primaryKey(),
    level: text("level").notNull(),
    service: text("service").notNull(),
    accountId: text("account_id"),
    message: text("message").notNull(),
    metadata: text("metadata"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("system_logs_created_idx").on(table.createdAt),
    index("system_logs_level_idx").on(table.level, table.createdAt),
  ],
);

export const workerStatus = sqliteTable("worker_status", {
  workerId: text("worker_id").primaryKey(),
  status: text("status").notNull(),
  heartbeatAt: text("heartbeat_at").notNull(),
  startedAt: text("started_at").notNull(),
});
