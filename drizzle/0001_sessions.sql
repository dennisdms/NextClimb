-- Introduce sessions (ADR-0005) and backfill existing ascents into them.
-- Hand-written: drizzle-kit's `ALTER TABLE ADD ... NOT NULL` cannot run against a
-- non-empty ascents table. Existing ascents are grouped chronologically; a gap of
-- more than 4h (14400000 ms, SESSION_GAP_MS in src/domain/session.ts) between
-- consecutive ascents starts a new session. Every backfilled session is ended,
-- spanning its first to its last ascent.
CREATE TABLE `sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer
);
--> statement-breakpoint
CREATE INDEX `sessions_started_at_idx` ON `sessions` (`started_at`);
--> statement-breakpoint
CREATE TABLE `__ascent_sessions` AS
SELECT `id`, SUM(`is_new`) OVER (ORDER BY `timestamp`, `id`) AS `grp`
FROM (
	SELECT `id`, `timestamp`,
		CASE
			WHEN LAG(`timestamp`) OVER (ORDER BY `timestamp`, `id`) IS NULL THEN 1
			WHEN `timestamp` - LAG(`timestamp`) OVER (ORDER BY `timestamp`, `id`) > 14400000 THEN 1
			ELSE 0
		END AS `is_new`
	FROM `ascents`
);
--> statement-breakpoint
INSERT INTO `sessions` (`id`, `started_at`, `ended_at`)
SELECT g.`grp`, MIN(a.`timestamp`), MAX(a.`timestamp`)
FROM `ascents` a JOIN `__ascent_sessions` g ON g.`id` = a.`id`
GROUP BY g.`grp`;
--> statement-breakpoint
CREATE TABLE `__new_ascents` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`timestamp` integer NOT NULL,
	`discipline` text NOT NULL,
	`grade` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_ascents` (`id`, `session_id`, `timestamp`, `discipline`, `grade`)
SELECT a.`id`, g.`grp`, a.`timestamp`, a.`discipline`, a.`grade`
FROM `ascents` a JOIN `__ascent_sessions` g ON g.`id` = a.`id`;
--> statement-breakpoint
-- Keep AUTOINCREMENT's high-water mark, so ids of already-deleted ascents are
-- never handed out again (undo restores an ascent under its original id).
UPDATE `sqlite_sequence`
SET `seq` = (SELECT `seq` FROM `sqlite_sequence` WHERE `name` = 'ascents')
WHERE `name` = '__new_ascents' AND EXISTS (SELECT 1 FROM `sqlite_sequence` WHERE `name` = 'ascents');
--> statement-breakpoint
DROP TABLE `ascents`;
--> statement-breakpoint
ALTER TABLE `__new_ascents` RENAME TO `ascents`;
--> statement-breakpoint
DROP TABLE `__ascent_sessions`;
--> statement-breakpoint
CREATE INDEX `ascents_timestamp_idx` ON `ascents` (`timestamp`);
--> statement-breakpoint
CREATE INDEX `ascents_session_id_idx` ON `ascents` (`session_id`);
