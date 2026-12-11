CREATE TABLE `debt_adjustments` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`store_id` text NOT NULL,
	`amount` integer NOT NULL,
	`reason` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "debt_adjustments_amount_valid" CHECK(typeof("amount") = 'integer' AND "amount" <> 0),
	CONSTRAINT "debt_adjustments_reason_not_empty" CHECK("reason" <> '')
);
--> statement-breakpoint
CREATE TABLE `debt_adjustment_allocations` (
	`adjustment_id` text NOT NULL,
	`invoice_id` text NOT NULL,
	`amount` integer NOT NULL,
	PRIMARY KEY(`adjustment_id`, `invoice_id`),
	FOREIGN KEY (`adjustment_id`) REFERENCES `debt_adjustments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "debt_adjustment_allocations_amount_valid" CHECK(typeof("amount") = 'integer' AND "amount" > 0)
);
--> statement-breakpoint
CREATE INDEX `debt_adjustment_allocations_by_invoice` ON `debt_adjustment_allocations` (`invoice_id`);