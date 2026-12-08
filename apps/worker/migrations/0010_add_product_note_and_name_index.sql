ALTER TABLE `products` ADD `note` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX `products_by_name` ON `products` (`name_unaccent`,`id`);