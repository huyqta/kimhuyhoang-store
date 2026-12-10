DROP INDEX `inventory_docs_by_store`;--> statement-breakpoint
CREATE INDEX `inventory_docs_by_store_type_time` ON `inventory_docs` (`store_id`,`type`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `inventory_docs_by_store_doc_no` ON `inventory_docs` (`store_id`,`doc_no`,`id`);--> statement-breakpoint
CREATE INDEX `inventory_docs_by_store_type_doc_no` ON `inventory_docs` (`store_id`,`type`,`doc_no`,`id`);--> statement-breakpoint
CREATE INDEX `inventory_docs_by_store` ON `inventory_docs` (`store_id`,`created_at`,`id`);--> statement-breakpoint
DROP INDEX `invoices_by_store`;--> statement-breakpoint
CREATE INDEX `invoices_by_store` ON `invoices` (`store_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `debt_payments_by_store` ON `debt_payments` (`store_id`,`created_at`,`id`);