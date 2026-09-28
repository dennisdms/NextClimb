import { desc, eq } from "drizzle-orm";
import { ascents, sessions } from "@/db/schema";
import type { Ascent } from "@/domain/ascent";
import type { Session } from "@/domain/session";
import { type Conn, type Db, type StoredAscent, type StoredSession, toStoredAscent } from "./rows";
import { getActiveSession, refitSession } from "./sessions";

/**
 * The query layer for ascents — together with ./sessions the only place that
 * talks to the store (ADR-0002).
 */
export type { Db, StoredAscent } from "./rows";

/**
 * Persist a validated Ascent into a session and return the stored row. The
 * session's start moves earlier if the ascent is backdated before it.
 */
export function createAscent(db: Db, sessionId: number, input: Ascent): StoredAscent {
  return db.transaction((tx) => {
    const row = tx
      .insert(ascents)
      .values({
        sessionId,
        timestamp: input.timestamp,
        discipline: input.discipline,
        grade: input.grade,
      })
      .returning()
      .get();
    refitSession(tx, sessionId);
    return toStoredAscent(row);
  });
}

/**
 * Permanently remove a stored ascent by id and re-fit its session (an ended
 * session left without ascents is kept, with its bounds unchanged). Returns
 * the session as it was *before* the delete, so the caller can hand it back to
 * `restoreAscent` for undo — or `null` if the ascent didn't exist.
 */
export function deleteAscent(db: Db, id: number): StoredSession | null {
  return db.transaction((tx) => {
    const row = tx.select().from(ascents).where(eq(ascents.id, id)).get();
    if (!row) return null;
    const session = tx.select().from(sessions).where(eq(sessions.id, row.sessionId)).get();
    tx.delete(ascents).where(eq(ascents.id, id)).run();
    refitSession(tx, row.sessionId);
    return session ?? null;
  });
}

/**
 * Undo a delete: put the ascent back under its original id and session. If
 * the session has meanwhile been removed (e.g. the active session was
 * discarded after its only climb was deleted), it is recreated from the
 * `session` snapshot `deleteAscent` returned — as ended if another session has
 * since become active, so there is never more than one. Restoring twice is a
 * no-op.
 */
export function restoreAscent(db: Db, ascent: StoredAscent, session: Session): void {
  db.transaction((tx) => {
    const active = getActiveSession(tx);
    const endedAt =
      session.endedAt ?? (active && active.id !== ascent.sessionId ? ascent.timestamp : null);
    tx.insert(sessions)
      .values({ id: ascent.sessionId, startedAt: session.startedAt, endedAt })
      .onConflictDoNothing()
      .run();
    tx.insert(ascents)
      .values({
        id: ascent.id,
        sessionId: ascent.sessionId,
        timestamp: ascent.timestamp,
        discipline: ascent.discipline,
        grade: ascent.grade,
      })
      .onConflictDoNothing()
      .run();
    refitSession(tx, ascent.sessionId);
  });
}

/** All ascents across sessions, newest first (ties broken by insertion order). */
export function listAscents(db: Conn): StoredAscent[] {
  return db
    .select()
    .from(ascents)
    .orderBy(desc(ascents.timestamp), desc(ascents.id))
    .all()
    .map(toStoredAscent);
}
