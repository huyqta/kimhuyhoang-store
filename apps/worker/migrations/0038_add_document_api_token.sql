ALTER TABLE `debt_payments` ADD `api_token_id` text REFERENCES api_tokens(id);--> statement-breakpoint
ALTER TABLE `invoices` ADD `api_token_id` text REFERENCES api_tokens(id);