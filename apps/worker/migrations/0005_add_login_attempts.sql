CREATE TABLE `login_attempts` (
	`username` text NOT NULL,
	`ip` text NOT NULL,
	`attempts` integer NOT NULL,
	`window_started_at` integer NOT NULL,
	PRIMARY KEY(`username`, `ip`)
);
--> statement-breakpoint
CREATE INDEX `login_attempts_window_started_at` ON `login_attempts` (`window_started_at`);--> statement-breakpoint
CREATE INDEX `sessions_expires_at` ON `sessions` (`expires_at`);