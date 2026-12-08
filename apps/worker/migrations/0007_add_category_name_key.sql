ALTER TABLE `categories` ADD `name_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `categories` SET `name_key` = lower(`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `categories_sibling_name` ON `categories` (`parent_id`,`name_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `categories_root_name` ON `categories` (`name_key`) WHERE "parent_id" IS NULL;--> statement-breakpoint
CREATE INDEX `products_category_id` ON `products` (`category_id`);