CREATE TABLE `debt_payment_allocations` (
	`payment_id` text NOT NULL,
	`invoice_id` text NOT NULL,
	`amount` integer NOT NULL,
	PRIMARY KEY(`payment_id`, `invoice_id`),
	FOREIGN KEY (`payment_id`) REFERENCES `debt_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "debt_payment_allocations_amount_valid" CHECK(typeof("amount") = 'integer' AND "amount" > 0)
);
--> statement-breakpoint
CREATE INDEX `debt_payment_allocations_by_invoice` ON `debt_payment_allocations` (`invoice_id`);--> statement-breakpoint
CREATE INDEX `invoices_debt_by_customer` ON `invoices` (`customer_id`,`sold_at`,`created_at`,`id`) WHERE "debt_amount" > 0;