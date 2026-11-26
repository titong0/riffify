CREATE TABLE `burst_rounds` (
	`id` text PRIMARY KEY NOT NULL,
	`artist_id` integer NOT NULL,
	`mode` text NOT NULL,
	`track_id` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `burst_rounds_created_idx` ON `burst_rounds` (`created_at`);--> statement-breakpoint
ALTER TABLE `ingestions` ADD `checked_at` text;--> statement-breakpoint
ALTER TABLE `ingestions` ADD `fingerprint` text;--> statement-breakpoint
ALTER TABLE `ingestions` ADD `catalog_version` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `ingestions` ADD `curation` text;