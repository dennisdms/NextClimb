import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { AscentRow, SessionRow } from "@/db/schema";
import * as schema from "@/db/schema";
import type { Ascent } from "@/domain/ascent";
import type { Discipline } from "@/domain/discipline";
import type { Grade } from "@/domain/grades";
import type { Session } from "@/domain/session";

/**
 * Shared types and row mappers for the query layer (ADR-0002). Every repo
 * function takes an explicit `db` handle — or a transaction, which offers the
 * same query API — so it can run against the app database or an in-memory test
 * database, and so the store could later be swapped without touching callers.
 */
export type Db = BetterSQLite3Database<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Conn = Db | Tx;

/** A persisted Ascent: the domain value plus its row id and session. */
export type StoredAscent = Ascent & { id: number; sessionId: number };

/** A persisted Session: the domain value plus its row id. */
export type StoredSession = Session & { id: number };

/** A session with its ascents, newest ascent first. */
export type StoredSessionWithAscents = StoredSession & { ascents: StoredAscent[] };

export function toStoredAscent(row: AscentRow): StoredAscent {
  return {
    id: row.id,
    sessionId: row.sessionId,
    timestamp: row.timestamp,
    // The store only ever holds validated disciplines and grades (the write
    // path guards them), so it is safe to restore their domain types here.
    discipline: row.discipline as Discipline,
    grade: row.grade as Grade,
  };
}

export function toStoredSession(row: SessionRow): StoredSession {
  return { id: row.id, startedAt: row.startedAt, endedAt: row.endedAt };
}
