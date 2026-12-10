CREATE TABLE `customer_debt_ledger` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`store_id` text NOT NULL,
	`amount` integer NOT NULL,
	`balance_after` integer NOT NULL,
	`ref_type` text NOT NULL,
	`ref_id` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "customer_debt_ledger_amount_valid" CHECK(typeof("amount") = 'integer' AND "amount" <> 0),
	CONSTRAINT "customer_debt_ledger_balance_integer" CHECK(typeof("balance_after") = 'integer'),
	CONSTRAINT "customer_debt_ledger_ref_type_valid" CHECK("ref_type" IN ('INVOICE', 'PAYMENT', 'ADJUSTMENT'))
);
--> statement-breakpoint
CREATE INDEX `customer_debt_ledger_by_customer` ON `customer_debt_ledger` (`customer_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`address` text,
	`group_name` text,
	`debt_limit` integer DEFAULT 0 NOT NULL,
	`debt_balance` integer DEFAULT 0 NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "customers_phone_not_empty" CHECK("phone" <> ''),
	CONSTRAINT "customers_debt_limit_valid" CHECK(typeof("debt_limit") = 'integer' AND "debt_limit" >= 0),
	CONSTRAINT "customers_debt_balance_integer" CHECK(typeof("debt_balance") = 'integer')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customers_code_unique` ON `customers` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `customers_phone` ON `customers` (`phone`);--> statement-breakpoint
CREATE TABLE `debt_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_no` text NOT NULL,
	`customer_id` text NOT NULL,
	`store_id` text NOT NULL,
	`amount` integer NOT NULL,
	`method` text NOT NULL,
	`note` text,
	`status` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`cancelled_by` text,
	`cancelled_at` integer,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cancelled_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "debt_payments_amount_valid" CHECK(typeof("amount") = 'integer' AND "amount" > 0),
	CONSTRAINT "debt_payments_method_valid" CHECK("method" IN ('CASH', 'TRANSFER')),
	CONSTRAINT "debt_payments_status_valid" CHECK("status" IN ('DONE', 'CANCELLED')),
	CONSTRAINT "debt_payments_cancel_info" CHECK(("status" = 'CANCELLED' AND "cancelled_by" IS NOT NULL AND "cancelled_at" IS NOT NULL)
      OR ("status" <> 'CANCELLED' AND "cancelled_by" IS NULL AND "cancelled_at" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `debt_payments_doc_no_unique` ON `debt_payments` (`doc_no`);--> statement-breakpoint
CREATE TABLE `invoice_items` (
	`id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`unit_price` integer NOT NULL,
	`discount` integer DEFAULT 0 NOT NULL,
	`cost_price` integer NOT NULL,
	`line_total` integer NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "invoice_items_quantity_valid" CHECK(typeof("quantity") = 'integer' AND "quantity" > 0),
	CONSTRAINT "invoice_items_unit_price_valid" CHECK(typeof("unit_price") = 'integer' AND "unit_price" >= 0),
	CONSTRAINT "invoice_items_discount_valid" CHECK(typeof("discount") = 'integer' AND "discount" >= 0),
	CONSTRAINT "invoice_items_cost_price_valid" CHECK(typeof("cost_price") = 'integer' AND "cost_price" >= 0),
	CONSTRAINT "invoice_items_line_total_valid" CHECK(typeof("line_total") = 'integer' AND "line_total" >= 0)
);
--> statement-breakpoint
CREATE INDEX `invoice_items_by_invoice` ON `invoice_items` (`invoice_id`);--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` text PRIMARY KEY NOT NULL,
	`invoice_no` text NOT NULL,
	`store_id` text NOT NULL,
	`warehouse_id` text NOT NULL,
	`type` text NOT NULL,
	`original_invoice_id` text,
	`customer_id` text,
	`subtotal` integer NOT NULL,
	`discount` integer DEFAULT 0 NOT NULL,
	`total` integer NOT NULL,
	`paid_cash` integer DEFAULT 0 NOT NULL,
	`paid_transfer` integer DEFAULT 0 NOT NULL,
	`debt_amount` integer DEFAULT 0 NOT NULL,
	`status` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`cancelled_by` text,
	`cancelled_at` integer,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`original_invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cancelled_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "invoices_type_valid" CHECK("type" IN ('SALE', 'RETURN')),
	CONSTRAINT "invoices_status_valid" CHECK("status" IN ('DONE', 'CANCELLED')),
	CONSTRAINT "invoices_return_has_original" CHECK(("type" = 'RETURN' AND "original_invoice_id" IS NOT NULL AND "original_invoice_id" <> "id")
        OR ("type" = 'SALE' AND "original_invoice_id" IS NULL)),
	CONSTRAINT "invoices_subtotal_valid" CHECK(typeof("subtotal") = 'integer' AND "subtotal" >= 0),
	CONSTRAINT "invoices_discount_valid" CHECK(typeof("discount") = 'integer' AND "discount" >= 0),
	CONSTRAINT "invoices_total_valid" CHECK(typeof("total") = 'integer' AND "total" >= 0),
	CONSTRAINT "invoices_paid_cash_valid" CHECK(typeof("paid_cash") = 'integer' AND "paid_cash" >= 0),
	CONSTRAINT "invoices_paid_transfer_valid" CHECK(typeof("paid_transfer") = 'integer' AND "paid_transfer" >= 0),
	CONSTRAINT "invoices_debt_amount_valid" CHECK(typeof("debt_amount") = 'integer' AND "debt_amount" >= 0),
	CONSTRAINT "invoices_total_matches" CHECK("total" = "subtotal" - "discount"),
	CONSTRAINT "invoices_payment_matches" CHECK("paid_cash" + "paid_transfer" + "debt_amount" = "total"),
	CONSTRAINT "invoices_debt_needs_customer" CHECK("debt_amount" = 0 OR "customer_id" IS NOT NULL),
	CONSTRAINT "invoices_cancel_info" CHECK(("status" = 'CANCELLED' AND "cancelled_by" IS NOT NULL AND "cancelled_at" IS NOT NULL)
      OR ("status" <> 'CANCELLED' AND "cancelled_by" IS NULL AND "cancelled_at" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_invoice_no_unique` ON `invoices` (`invoice_no`);--> statement-breakpoint
CREATE INDEX `invoices_by_store` ON `invoices` (`store_id`,`created_at`);