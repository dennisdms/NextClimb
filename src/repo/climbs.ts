import { desc, eq } from "drizzle-orm";
import { climbs, sessions } from "@/db/schema";
import type { Climb } from "@/domain/climb";
import type { Session } from "@/domain/session";
import { climbValues, type Conn, type Db, type StoredClimb, type StoredSession, toStoredClimb, toStoredSession } from "./rows";
import { getActiveSession, refitSession, touchSession } from "./sessions";

/**
 * The query layer for climbs — together with ./sessions the only place that
 * talks to the store (ADR-0002).
 */
export type { Db, StoredClimb } from "./rows";

/**
 * Persist a validated Climb into a session and return the stored row. The
 * session's start moves earlier if the climb is backdated before it.
 */
export function createClimb(db: Db, sessionId: number, input: Climb, now = new Date()): StoredClimb {
  return db.transaction((tx) => {
    const row = tx
      .insert(climbs)
      .values({ sessionId, ...climbValues(input) })
      .returning()
      .get();
    refitSession(tx, sessionId);
    touchSession(tx, sessionId, now);
    return toStoredClimb(row);
  });
}

/**
 * Permanently remove a stored climb by id and re-fit its session (an ended
 * session left without climbs is kept, with its bounds unchanged). Returns
 * the session as it was *before* the delete, so the caller can hand it back to
 * `restoreClimb` for undo — or `null` if the climb didn't exist.
 */
export function deleteClimb(db: Db, id: number, now = new Date()): StoredSession | null {
  return db.transaction((tx) => {
    const row = tx.select().from(climbs).where(eq(climbs.id, id)).get();
    if (!row) return null;
    const session = tx.select().from(sessions).where(eq(sessions.id, row.sessionId)).get();
    tx.delete(climbs).where(eq(climbs.id, id)).run();
    refitSession(tx, row.sessionId);
    touchSession(tx, row.sessionId, now);
    return session ? toStoredSession(session) : null;
  });
}

/**
 * Undo a delete: put the climb back under its original id and session. If
 * the session has meanwhile been removed (e.g. the active session was
 * discarded after its only climb was deleted), it is recreated from the
 * `session` snapshot `deleteClimb` returned — as ended if another session has
 * since become active, so there is never more than one. Restoring twice is a
 * no-op.
 */
export function restoreClimb(db: Db, climb: StoredClimb, session: Session, now = new Date()): void {
  db.transaction((tx) => {
    const active = getActiveSession(tx);
    const endedAt =
      session.endedAt ?? (active && active.id !== climb.sessionId ? climb.timestamp : null);
    tx.insert(sessions)
      .values({ id: climb.sessionId, startedAt: session.startedAt, endedAt })
      .onConflictDoNothing()
      .run();
    tx.insert(climbs)
      .values({ id: climb.id, sessionId: climb.sessionId, ...climbValues(climb) })
      .onConflictDoNothing()
      .run();
    refitSession(tx, climb.sessionId);
    touchSession(tx, climb.sessionId, now);
  });
}

/** All climbs across sessions, newest first (ties broken by insertion order). */
export function listClimbs(db: Conn): StoredClimb[] {
  return db
    .select()
    .from(climbs)
    .orderBy(desc(climbs.timestamp), desc(climbs.id))
    .all()
    .map(toStoredClimb);
}
