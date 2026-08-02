import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * The one and only table (ADR-0001: ascent-only, flat model). Columns are
 * exactly the Ascent's `{ timestamp, discipline, grade }` plus a surrogate row
 * id for identity. There are deliberately no attempt/outcome columns.
 *
 * `timestamp` is stored as integer epoch-ms so it sorts chronologically at the
 * database level; the index backs the reverse-chronological history list.
 */
export const ascents = sqliteTable(
  "ascents",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    timestamp: integer("timestamp", { mode: "timestamp_ms" }).notNull(),
    discipline: text("discipline").notNull(),
    grade: text("grade").notNull(),
  },
  (table) => [index("ascents_timestamp_idx").on(table.timestamp)],
);

export type AscentRow = typeof ascents.$inferSelect;
export type NewAscentRow = typeof ascents.$inferInsert;
