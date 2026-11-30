CREATE TABLE `users` (
  `id` text PRIMARY KEY NOT NULL,
  `username` text NOT NULL,
  `password_hash` text NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);
--> statement-breakpoint
CREATE TABLE `accounts` (
  `id` text PRIMARY KEY NOT NULL,
  `profile_name` text NOT NULL,
  `gmail_address` text NOT NULL,
  `encrypted_app_password` text NOT NULL,
  `upwork_profile_url` text,
  `color` text,
  `notes` text,
  `telegram_channel_id` text,
  `enabled` integer NOT NULL DEFAULT 1,
  `connection_status` text NOT NULL DEFAULT 'disconnected',
  `last_connected_at` text,
  `last_error` text,
  `reconnect_requested_at` text,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_gmail_address_unique` ON `accounts` (`gmail_address`);
--> statement-breakpoint
CREATE TABLE `mailbox_states` (
  `account_id` text NOT NULL,
  `mailbox` text NOT NULL,
  `uid_validity` text NOT NULL,
  `last_processed_uid` integer NOT NULL DEFAULT 0,
  `last_synced_at` text,
  PRIMARY KEY (`account_id`, `mailbox`),
  FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `notifications` (
  `id` text PRIMARY KEY NOT NULL,
  `account_id` text NOT NULL,
  `gmail_message_id` text,
  `email_message_id` text,
  `imap_uid` integer NOT NULL,
  `uid_validity` text NOT NULL,
  `mailbox` text NOT NULL,
  `from_address` text,
  `to_address` text,
  `subject` text,
  `client_name` text,
  `project_title` text,
  `greeted_name` text,
  `message_preview` text,
  `conversation_url` text,
  `received_at` text NOT NULL,
  `detected_at` text NOT NULL,
  `created_at` text NOT NULL,
  FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_imap_uid_unique` ON `notifications` (`account_id`, `mailbox`, `uid_validity`, `imap_uid`);
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_email_message_unique` ON `notifications` (`account_id`, `email_message_id`) WHERE `email_message_id` IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_gmail_message_unique` ON `notifications` (`account_id`, `gmail_message_id`) WHERE `gmail_message_id` IS NOT NULL;
--> statement-breakpoint
CREATE INDEX `notifications_account_received_idx` ON `notifications` (`account_id`, `received_at`);
--> statement-breakpoint
CREATE INDEX `notifications_received_idx` ON `notifications` (`received_at`);
--> statement-breakpoint
CREATE TABLE `notification_deliveries` (
  `id` text PRIMARY KEY NOT NULL,
  `notification_id` text NOT NULL,
  `channel_id` text,
  `telegram_message_id` text,
  `status` text NOT NULL,
  `attempts` integer NOT NULL DEFAULT 0,
  `next_retry_at` text,
  `lease_expires_at` text,
  `delivered_at` text,
  `last_error` text,
  `created_at` text NOT NULL,
  FOREIGN KEY (`notification_id`) REFERENCES `notifications`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `notification_deliveries_status_idx` ON `notification_deliveries` (`status`, `next_retry_at`);
--> statement-breakpoint
CREATE INDEX `notification_deliveries_notification_idx` ON `notification_deliveries` (`notification_id`);
--> statement-breakpoint
CREATE TABLE `settings` (
  `key` text PRIMARY KEY NOT NULL,
  `value` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `system_logs` (
  `id` text PRIMARY KEY NOT NULL,
  `level` text NOT NULL,
  `service` text NOT NULL,
  `account_id` text,
  `message` text NOT NULL,
  `metadata` text,
  `created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `system_logs_created_idx` ON `system_logs` (`created_at`);
--> statement-breakpoint
CREATE INDEX `system_logs_level_idx` ON `system_logs` (`level`, `created_at`);
--> statement-breakpoint
CREATE TABLE `worker_status` (
  `worker_id` text PRIMARY KEY NOT NULL,
  `status` text NOT NULL,
  `heartbeat_at` text NOT NULL,
  `started_at` text NOT NULL
);
