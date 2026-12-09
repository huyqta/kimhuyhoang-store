CREATE TABLE `inventory_doc_items` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`unit_price` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`doc_id`) REFERENCES `inventory_docs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "inventory_doc_items_quantity_valid" CHECK(typeof("quantity") = 'integer' AND "quantity" > 0),
	CONSTRAINT "inventory_doc_items_unit_price_valid" CHECK(typeof("unit_price") = 'integer' AND "unit_price" >= 0)
);
--> statement-breakpoint
CREATE INDEX `inventory_doc_items_by_doc` ON `inventory_doc_items` (`doc_id`);--> statement-breakpoint
CREATE TABLE `inventory_docs` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_no` text NOT NULL,
	`store_id` text NOT NULL,
	`type` text NOT NULL,
	`reason` text,
	`warehouse_id` text NOT NULL,
	`to_warehouse_id` text,
	`supplier_name` text,
	`status` text NOT NULL,
	`note` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`cancelled_by` text,
	`cancelled_at` integer,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cancelled_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "inventory_docs_type_valid" CHECK("type" IN ('IMPORT', 'EXPORT', 'TRANSFER')),
	CONSTRAINT "inventory_docs_status_valid" CHECK("status" IN ('DRAFT', 'DONE', 'CANCELLED')),
	CONSTRAINT "inventory_docs_transfer_target" CHECK(("type" = 'TRANSFER' AND "to_warehouse_id" IS NOT NULL AND "to_warehouse_id" <> "warehouse_id")
        OR ("type" <> 'TRANSFER' AND "to_warehouse_id" IS NULL)),
	CONSTRAINT "inventory_docs_cancel_info" CHECK(("status" = 'CANCELLED' AND "cancelled_by" IS NOT NULL AND "cancelled_at" IS NOT NULL)
        OR ("status" <> 'CANCELLED' AND "cancelled_by" IS NULL AND "cancelled_at" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_docs_doc_no_unique` ON `inventory_docs` (`doc_no`);--> statement-breakpoint
CREATE INDEX `inventory_docs_by_store` ON `inventory_docs` (`store_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `stock_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`warehouse_id` text NOT NULL,
	`quantity_change` integer NOT NULL,
	`quantity_after` integer NOT NULL,
	`ref_type` text NOT NULL,
	`ref_id` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "stock_movements_change_valid" CHECK(typeof("quantity_change") = 'integer' AND "quantity_change" <> 0),
	CONSTRAINT "stock_movements_after_integer" CHECK(typeof("quantity_after") = 'integer'),
	CONSTRAINT "stock_movements_ref_type_valid" CHECK("ref_type" IN ('INVOICE', 'INVENTORY_DOC'))
);
--> statement-breakpoint
CREATE INDEX `stock_movements_card` ON `stock_movements` (`product_id`,`warehouse_id`,`created_at`);