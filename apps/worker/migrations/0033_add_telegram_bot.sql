CREATE TABLE `telegram_updates` (
	`update_id` integer PRIMARY KEY NOT NULL,
	`received_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `telegram_updates_by_time` ON `telegram_updates` (`received_at`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`default_debt_limit` integer NOT NULL,
	`daily_report_hour` integer DEFAULT 21 NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "settings_single_row" CHECK("id" = 'app'),
	CONSTRAINT "settings_default_debt_limit_valid" CHECK(typeof("default_debt_limit") = 'integer' AND "default_debt_limit" >= 0),
	CONSTRAINT "settings_daily_report_hour_valid" CHECK(typeof("daily_report_hour") = 'integer' AND "daily_report_hour" BETWEEN 0 AND 23)
);
--> statement-breakpoint
INSERT INTO `__new_settings`("id", "default_debt_limit", "updated_at") SELECT "id", "default_debt_limit", "updated_at" FROM `settings`;--> statement-breakpoint
DROP TABLE `settings`;--> statement-breakpoint
ALTER TABLE `__new_settings` RENAME TO `settings`;--> statement-breakpoint
PRAGMA foreign_keys=ON;