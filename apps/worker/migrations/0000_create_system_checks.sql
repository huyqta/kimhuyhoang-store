CREATE TABLE `system_checks` (
	`name` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`checked_at` integer NOT NULL,
	CONSTRAINT "system_checks_count_positive" CHECK("count" > 0)
);
