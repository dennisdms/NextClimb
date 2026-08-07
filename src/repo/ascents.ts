import { desc, eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { type AscentRow, ascents } from "@/db/schema";
import * as schema from "@/db/schema";
import type { Ascent } from "@/domain/ascent";
import type { Discipline } from "@/domain/discipline";
import type { Grade } from "@/domain/grades";

/**
 * The query layer — the only place that talks to the store (ADR-0002). Every
 * function takes an explicit `db` handle so it can run against the app database
 * or an in-memory test database, and so the store could later be swapped without
 * touching callers.
 */
export type Db = BetterSQLite3Database<typeof schema>;

/** A persisted Ascent: the domain value plus its surrogate row id. */
export type StoredAscent = Ascent & { id: number };

/** Persist a validated Ascent and return the stored row. */
export function createAscent(db: Db, input: Ascent): StoredAscent {
  const row = db
    .insert(ascents)
    .values({
      timestamp: input.timestamp,
      discipline: input.discipline,
      grade: input.grade,
    })
    .returning()
    .get();
  return toStored(row);
}

/** Permanently remove a stored ascent by id. */
export function deleteAscent(db: Db, id: number): void {
  db.delete(ascents).where(eq(ascents.id, id)).run();
}

/** All ascents, newest first (ties broken by insertion order). */
export function listAscents(db: Db): StoredAscent[] {
  return db
    .select()
    .from(ascents)
    .orderBy(desc(ascents.timestamp), desc(ascents.id))
    .all()
    .map(toStored);
}

function toStored(row: AscentRow): StoredAscent {
  return {
    id: row.id,
    timestamp: row.timestamp,
    // The store only ever holds validated disciplines and grades (the write
    // path guards them), so it is safe to restore their domain types here.
    discipline: row.discipline as Discipline,
    grade: row.grade as Grade,
  };
}
