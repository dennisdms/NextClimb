import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * A Session is one visit to the wall (ADR-0005). It is started explicitly before
 * any ascent can be logged and ended explicitly afterwards. `endedAt` is `null`
 * while the session is active; at most one session is active at a time (enforced
 * by the write path, not the schema).
 *
 * Both bounds are stored as integer epoch-ms like `ascents.timestamp`, so they
 * sort chronologically at the database level.
 */
export const sessions = sqliteTable(
  "sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
    endedAt: integer("ended_at", { mode: "timestamp_ms" }),
  },
  (table) => [index("sessions_started_at_idx").on(table.startedAt)],
);

/**
 * One successful climb, always inside a Session (ADR-0005, amending ADR-0001).
 * Columns are the Ascent's `{ timestamp, discipline, grade }`, its session, and a
 * surrogate row id. There are deliberately no attempt/outcome columns.
 *
 * Deleting a session deletes its ascents.
 */
export const ascents = sqliteTable(
  "ascents",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    timestamp: integer("timestamp", { mode: "timestamp_ms" }).notNull(),
    discipline: text("discipline").notNull(),
    grade: text("grade").notNull(),
  },
  (table) => [
    index("ascents_timestamp_idx").on(table.timestamp),
    index("ascents_session_id_idx").on(table.sessionId),
  ],
);

export type SessionRow = typeof sessions.$inferSelect;
export type AscentRow = typeof ascents.$inferSelect;
export type NewAscentRow = typeof ascents.$inferInsert;
