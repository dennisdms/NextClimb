-- Climb outcomes (ADR-0006): the `ascents` table becomes `climbs`, and every
-- climb gains an outcome. Hand-written so the table is renamed in place, never
-- dropped and recreated: every row keeps its id, session and fields. Rows
-- recorded before outcomes existed were all successes with no flash/repeat
-- distinction, so they take the default, 'send'.
ALTER TABLE `ascents` RENAME TO `climbs`;
--> statement-breakpoint
ALTER TABLE `climbs` ADD `outcome` text DEFAULT 'send' NOT NULL;
--> statement-breakpoint
DROP INDEX `ascents_timestamp_idx`;
--> statement-breakpoint
CREATE INDEX `climbs_timestamp_idx` ON `climbs` (`timestamp`);
--> statement-breakpoint
DROP INDEX `ascents_session_id_idx`;
--> statement-breakpoint
CREATE INDEX `climbs_session_id_idx` ON `climbs` (`session_id`);
