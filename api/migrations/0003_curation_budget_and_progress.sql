CREATE TABLE `ai_usage` (
	`day` text PRIMARY KEY NOT NULL,
	`neurons` real DEFAULT 0 NOT NULL,
	`requests` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE `ingestions` ADD `progress_done` integer;--> statement-breakpoint
ALTER TABLE `ingestions` ADD `progress_total` integer;