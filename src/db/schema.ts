import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { OUTCOMES } from "@/domain/outcome";

/**
 * A Session is one visit to the wall (ADR-0005). It is started explicitly before
 * any climb can be logged and ended explicitly afterwards. `endedAt` is `null`
 * while the session is active; at most one session is active at a time (enforced
 * by the write path, not the schema).
 *
 * Both bounds are stored as integer epoch-ms like `climbs.timestamp`, so they
 * sort chronologically at the database level.
 *
 * `lastActiveAt` is the last write to the session, for auto-ending (ADR-0007).
 */
export const sessions = sqliteTable(
  "sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
    endedAt: integer("ended_at", { mode: "timestamp_ms" }),
    lastActiveAt: integer("last_active_at", { mode: "timestamp_ms" }),
  },
  (table) => [index("sessions_started_at_idx").on(table.startedAt)],
);

/**
 * One climb, always inside a Session (ADR-0005, ADR-0006). Columns are the
 * Climb's `{ timestamp, discipline, grade, outcome }`, its session, and a
 * surrogate row id. Rows from before outcomes existed migrated as `send`.
 *
 * Deleting a session deletes its climbs.
 */
export const climbs = sqliteTable(
  "climbs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    timestamp: integer("timestamp", { mode: "timestamp_ms" }).notNull(),
    discipline: text("discipline").notNull(),
    grade: text("grade").notNull(),
    outcome: text("outcome", { enum: OUTCOMES }).notNull().default("send"),
  },
  (table) => [
    index("climbs_timestamp_idx").on(table.timestamp),
    index("climbs_session_id_idx").on(table.sessionId),
  ],
);

/** User preferences as key/value pairs; a missing key takes its default. */
export const preferences = sqliteTable("preferences", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type SessionRow = typeof sessions.$inferSelect;
export type ClimbRow = typeof climbs.$inferSelect;
export type NewClimbRow = typeof climbs.$inferInsert;
