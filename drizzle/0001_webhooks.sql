ALTER TABLE `accounts` ADD `api_key_hash` text;
--> statement-breakpoint
ALTER TABLE `accounts` ADD `api_key_prefix` text;
--> statement-breakpoint
ALTER TABLE `accounts` ADD `last_heartbeat_at` text;
--> statement-breakpoint
ALTER TABLE `accounts` ADD `last_notification_at` text;
--> statement-breakpoint
ALTER TABLE `accounts` ADD `health_status` text NOT NULL DEFAULT 'pending_setup';
--> statement-breakpoint
UPDATE `accounts` SET `health_status` = CASE WHEN `enabled` = 0 THEN 'disabled' ELSE 'pending_setup' END;
--> statement-breakpoint
CREATE TABLE `notifications_new` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`gmail_message_id` text,
	`email_message_id` text,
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
	`is_test` integer NOT NULL DEFAULT 0,
	`created_at` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `notifications_new` (`id`, `account_id`, `gmail_message_id`, `email_message_id`, `from_address`, `to_address`, `subject`, `client_name`, `project_title`, `greeted_name`, `message_preview`, `conversation_url`, `received_at`, `detected_at`, `is_test`, `created_at`)
SELECT `id`, `account_id`, `gmail_message_id`, `email_message_id`, `from_address`, `to_address`, `subject`, `client_name`, `project_title`, `greeted_name`, `message_preview`, `conversation_url`, `received_at`, `detected_at`, 0, `created_at` FROM `notifications`;
--> statement-breakpoint
DROP TABLE `notifications`;
--> statement-breakpoint
ALTER TABLE `notifications_new` RENAME TO `notifications`;
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_gmail_message_unique` ON `notifications` (`account_id`, `gmail_message_id`) WHERE `gmail_message_id` IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_email_message_unique` ON `notifications` (`account_id`, `email_message_id`) WHERE `email_message_id` IS NOT NULL;
--> statement-breakpoint
CREATE INDEX `notifications_account_received_idx` ON `notifications` (`account_id`, `received_at`);
--> statement-breakpoint
CREATE INDEX `notifications_received_idx` ON `notifications` (`received_at`);
--> statement-breakpoint
DROP TABLE IF EXISTS `mailbox_states`;
--> statement-breakpoint
ALTER TABLE `accounts` DROP COLUMN `encrypted_app_password`;
--> statement-breakpoint
ALTER TABLE `accounts` DROP COLUMN `connection_status`;
--> statement-breakpoint
ALTER TABLE `accounts` DROP COLUMN `last_connected_at`;
--> statement-breakpoint
ALTER TABLE `accounts` DROP COLUMN `reconnect_requested_at`;
