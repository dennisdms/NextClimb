CREATE TABLE `ascents` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`timestamp` integer NOT NULL,
	`discipline` text NOT NULL,
	`grade` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ascents_timestamp_idx` ON `ascents` (`timestamp`);