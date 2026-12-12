CREATE TABLE `code_counters` (
	`prefix` text PRIMARY KEY NOT NULL,
	`last_no` integer NOT NULL,
	CONSTRAINT "code_counters_last_no_valid" CHECK(typeof("last_no") = 'integer' AND "last_no" >= 0)
);
