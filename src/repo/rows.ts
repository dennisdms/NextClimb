import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { ClimbRow, SessionRow } from "@/db/schema";
import * as schema from "@/db/schema";
import type { Climb } from "@/domain/climb";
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

/** A persisted Climb: the domain value plus its row id and session. */
export type StoredClimb = Climb & { id: number; sessionId: number };

/** A persisted Session: the domain value plus its row id. */
export type StoredSession = Session & { id: number };

/** A session with its climbs, newest climb first. */
export type StoredSessionWithClimbs = StoredSession & { climbs: StoredClimb[] };

/** A Climb's own fields, as written to a `climbs` row. */
export function climbValues(climb: Climb): Climb {
  const { timestamp, discipline, grade, outcome } = climb;
  return { timestamp, discipline, grade, outcome };
}

export function toStoredClimb(row: ClimbRow): StoredClimb {
  return {
    id: row.id,
    sessionId: row.sessionId,
    timestamp: row.timestamp,
    // The store only ever holds validated disciplines and grades (the write
    // path guards them), so it is safe to restore their domain types here.
    discipline: row.discipline as Discipline,
    grade: row.grade as Grade,
    outcome: row.outcome,
  };
}

export function toStoredSession(row: SessionRow): StoredSession {
  return { id: row.id, startedAt: row.startedAt, endedAt: row.endedAt };
}
