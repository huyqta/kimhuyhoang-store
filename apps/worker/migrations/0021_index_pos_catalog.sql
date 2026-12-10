CREATE INDEX `products_by_updated_at` ON `products` (`updated_at`);--> statement-breakpoint
CREATE INDEX `stock_by_warehouse_updated_at` ON `stock` (`warehouse_id`,`updated_at`);