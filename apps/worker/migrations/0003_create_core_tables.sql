CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`parent_id` text,
	FOREIGN KEY (`parent_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "categories_not_own_parent" CHECK("parent_id" <> "id")
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`barcode` text,
	`name` text NOT NULL,
	`name_unaccent` text NOT NULL,
	`category_id` text,
	`unit` text NOT NULL,
	`sale_price` integer DEFAULT 0 NOT NULL,
	`cost_price` integer DEFAULT 0 NOT NULL,
	`min_stock` integer DEFAULT 0 NOT NULL,
	`image_key` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "products_barcode_not_empty" CHECK("barcode" <> ''),
	CONSTRAINT "products_sale_price_valid" CHECK(typeof("sale_price") = 'integer' AND "sale_price" >= 0),
	CONSTRAINT "products_cost_price_valid" CHECK(typeof("cost_price") = 'integer' AND "cost_price" >= 0),
	CONSTRAINT "products_min_stock_valid" CHECK(typeof("min_stock") = 'integer' AND "min_stock" >= 0),
	CONSTRAINT "products_is_active_boolean" CHECK("is_active" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_code_unique` ON `products` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `products_barcode` ON `products` (`barcode`);--> statement-breakpoint
CREATE TABLE `store_prices` (
	`store_id` text NOT NULL,
	`product_id` text NOT NULL,
	`sale_price` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`store_id`, `product_id`),
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "store_prices_sale_price_valid" CHECK(typeof("sale_price") = 'integer' AND "sale_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`action` text NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text NOT NULL,
	`reason` text,
	`payload` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `doc_counters` (
	`store_id` text NOT NULL,
	`doc_type` text NOT NULL,
	`last_no` integer NOT NULL,
	PRIMARY KEY(`store_id`, `doc_type`),
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "doc_counters_last_no_valid" CHECK(typeof("last_no") = 'integer' AND "last_no" >= 0)
);
--> statement-breakpoint
CREATE TABLE `stock` (
	`product_id` text NOT NULL,
	`warehouse_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`product_id`, `warehouse_id`),
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "stock_quantity_integer" CHECK(typeof("quantity") = 'integer')
);
--> statement-breakpoint
CREATE TABLE `stores` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`address` text,
	`phone` text,
	`receipt_footer` text,
	`is_active` integer DEFAULT true NOT NULL,
	CONSTRAINT "stores_is_active_boolean" CHECK("is_active" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stores_code_unique` ON `stores` (`code`);--> statement-breakpoint
CREATE TABLE `warehouses` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text,
	`name` text NOT NULL,
	`address` text,
	`is_default_for_store` integer DEFAULT false NOT NULL,
	`allow_negative_stock` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "warehouses_default_needs_store" CHECK("is_default_for_store" = 0 OR "store_id" IS NOT NULL),
	CONSTRAINT "warehouses_is_default_boolean" CHECK("is_default_for_store" IN (0, 1)),
	CONSTRAINT "warehouses_allow_negative_boolean" CHECK("allow_negative_stock" IN (0, 1)),
	CONSTRAINT "warehouses_is_active_boolean" CHECK("is_active" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `warehouses_one_default_per_store` ON `warehouses` (`store_id`) WHERE "is_default_for_store" = 1;--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`current_store_id` text,
	`expires_at` integer NOT NULL,
	`revoked_at` integer,
	`user_agent` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`current_store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sessions_user_id` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `user_stores` (
	`user_id` text NOT NULL,
	`store_id` text NOT NULL,
	PRIMARY KEY(`user_id`, `store_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`full_name` text NOT NULL,
	`role` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	CONSTRAINT "users_username_lowercase" CHECK("username" = lower("username")),
	CONSTRAINT "users_role_valid" CHECK("role" IN ('ADMIN', 'USER')),
	CONSTRAINT "users_is_active_boolean" CHECK("is_active" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);