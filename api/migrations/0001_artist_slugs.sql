CREATE TABLE `artist_slugs` (
	`slug` text PRIMARY KEY NOT NULL,
	`artist_id` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `artist_slugs_artist_idx` ON `artist_slugs` (`artist_id`);