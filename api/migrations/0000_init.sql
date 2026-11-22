CREATE TABLE `artists` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`picture_url` text NOT NULL,
	`fans` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ingestions` (
	`artist_id` integer PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`attempts` integer DEFAULT 1 NOT NULL,
	`error` text,
	`started_at` text NOT NULL,
	`finished_at` text
);
--> statement-breakpoint
CREATE TABLE `puzzles` (
	`pool_id` text NOT NULL,
	`date` text NOT NULL,
	`track_id` integer NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`pool_id`, `date`)
);
--> statement-breakpoint
CREATE TABLE `tracks` (
	`id` integer PRIMARY KEY NOT NULL,
	`artist_id` integer NOT NULL,
	`title` text NOT NULL,
	`title_key` text NOT NULL,
	`album_id` integer NOT NULL,
	`album_title` text NOT NULL,
	`cover_url` text NOT NULL,
	`rank` integer NOT NULL,
	`duration_sec` integer NOT NULL,
	`is_top` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`artist_id`) REFERENCES `artists`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tracks_artist_idx` ON `tracks` (`artist_id`,`is_top`);