CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`default_debt_limit` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "settings_single_row" CHECK("id" = 'app'),
	CONSTRAINT "settings_default_debt_limit_valid" CHECK(typeof("default_debt_limit") = 'integer' AND "default_debt_limit" >= 0)
);
--> statement-breakpoint
ALTER TABLE `customers` ADD `name_unaccent` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX `customers_by_name` ON `customers` (`name_unaccent`,`id`);