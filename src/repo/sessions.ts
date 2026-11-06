import { desc, eq, isNull } from "drizzle-orm";
import { climbs, sessions } from "@/db/schema";
import type { SessionWithClimbs } from "@/domain/csv";
import { type AutoEndMinutes, autoEndAt, fitBounds } from "@/domain/session";
import {
  climbValues,
  type Conn,
  type Db,
  type StoredSession,
  type StoredSessionWithClimbs,
  toStoredClimb,
  toStoredSession,
} from "./rows";

export type { StoredSession, StoredSessionWithClimbs } from "./rows";

/** The session currently in progress, if any. */
export function getActiveSession(db: Conn): StoredSession | null {
  const row = db.select().from(sessions).where(isNull(sessions.endedAt)).get();
  return row ? toStoredSession(row) : null;
}

/**
 * Start a session at `now`. Only one session may be active at a time, so if one
 * already is, it is returned unchanged instead — a double-tap on "Start
 * session" is harmless.
 */
export function startSession(db: Db, now: Date): StoredSession {
  return db.transaction((tx) => {
    const active = getActiveSession(tx);
    if (active) return active;
    const row = tx.insert(sessions).values({ startedAt: now, endedAt: null, lastActiveAt: now }).returning().get();
    return toStoredSession(row);
  });
}

/** Record activity on a session, pushing back its auto-end. */
export function touchSession(db: Conn, id: number, now: Date): void {
  db.update(sessions).set({ lastActiveAt: now }).where(eq(sessions.id, id)).run();
}

export type AutoEndCheck =
  | { status: "none" }
  | { status: "ended"; id: number }
  | { status: "active"; session: StoredSession; endsAt: Date | null };

/**
 * The active session, after ending it if idle past `minutes` (ADR-0007).
 * `endsAt` is when it will auto-end.
 */
export function autoEndIdleSession(db: Db, now: Date, minutes: AutoEndMinutes): AutoEndCheck {
  const row = db.select().from(sessions).where(isNull(sessions.endedAt)).get();
  if (!row) return { status: "none" };
  const times = db
    .select({ timestamp: climbs.timestamp })
    .from(climbs)
    .where(eq(climbs.sessionId, row.id))
    .all();
  const endsAt = autoEndAt(row, times, minutes);
  if (endsAt !== null && now.getTime() >= endsAt.getTime()) {
    endSession(db, row.id);
    return { status: "ended", id: row.id };
  }
  return { status: "active", session: toStoredSession(row), endsAt };
}

/**
 * End a session at the time of its last climb. A session ended without any
 * climbs has nothing to record, so it is discarded instead. Ending an already
 * ended session changes nothing.
 */
export function endSession(db: Db, id: number): "ended" | "discarded" | "missing" {
  return db.transaction((tx) => {
    const row = tx.select().from(sessions).where(eq(sessions.id, id)).get();
    if (!row) return "missing";
    if (row.endedAt !== null) return "ended";
    const count = tx.select({ id: climbs.id }).from(climbs).where(eq(climbs.sessionId, id)).all().length;
    if (count === 0) {
      deleteSession(tx, id);
      return "discarded";
    }
    // Any non-null end marks it ended; refitSession sets it to the last climb.
    tx.update(sessions).set({ endedAt: row.startedAt }).where(eq(sessions.id, id)).run();
    refitSession(tx, id);
    return "ended";
  });
}

/** Permanently remove a session and (by cascade) all of its climbs. */
export function deleteSession(db: Conn, id: number): void {
  db.delete(sessions).where(eq(sessions.id, id)).run();
}

/**
 * Re-derive a session's bounds from its climbs (see `fitBounds`): after a
 * climb is added, removed or restored. Returns the session as it now stands,
 * or `null` if it doesn't exist.
 */
export function refitSession(db: Conn, id: number): StoredSession | null {
  const row = db.select().from(sessions).where(eq(sessions.id, id)).get();
  if (!row) return null;
  const times = db
    .select({ timestamp: climbs.timestamp })
    .from(climbs)
    .where(eq(climbs.sessionId, id))
    .all();
  const fitted = fitBounds(toStoredSession(row), times);
  db.update(sessions).set(fitted).where(eq(sessions.id, id)).run();
  return { id, ...fitted };
}

/**
 * Every session with its climbs: the active session first, then the rest
 * newest first. Climbs within a session are newest first.
 */
export function listSessions(db: Conn): StoredSessionWithClimbs[] {
  const sessionRows = db.select().from(sessions).orderBy(desc(sessions.startedAt), desc(sessions.id)).all();
  const climbRows = db.select().from(climbs).orderBy(desc(climbs.timestamp), desc(climbs.id)).all();

  const bySession = new Map<number, StoredSessionWithClimbs>();
  for (const row of sessionRows) {
    bySession.set(row.id, { ...toStoredSession(row), climbs: [] });
  }
  for (const row of climbRows) {
    bySession.get(row.sessionId)?.climbs.push(toStoredClimb(row));
  }
  const list = [...bySession.values()];
  return [...list.filter((s) => s.endedAt === null), ...list.filter((s) => s.endedAt !== null)];
}

/** One session with its climbs (newest first), or `null` if it doesn't exist. */
export function getSession(db: Conn, id: number): StoredSessionWithClimbs | null {
  const row = db.select().from(sessions).where(eq(sessions.id, id)).get();
  if (!row) return null;
  const climbRows = db
    .select()
    .from(climbs)
    .where(eq(climbs.sessionId, id))
    .orderBy(desc(climbs.timestamp), desc(climbs.id))
    .all();
  return { ...toStoredSession(row), climbs: climbRows.map(toStoredClimb) };
}

/**
 * Replace every session and climb with `imported`, atomically: on any failure
 * the previous data is left untouched. Bounds are re-fitted to the imported
 * climbs, so a hand-edited file can't produce a session that disagrees with
 * its own climbs. At most one imported session may be active.
 */
export function replaceAllSessions(db: Db, imported: readonly SessionWithClimbs[]): void {
  if (imported.filter((s) => s.endedAt === null).length > 1) {
    throw new Error("At most one session can be in progress.");
  }
  db.transaction((tx) => {
    tx.delete(climbs).run();
    tx.delete(sessions).run();
    const ordered = [...imported].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
    for (const session of ordered) {
      const bounds = fitBounds(session, session.climbs);
      const { id } = tx.insert(sessions).values(bounds).returning({ id: sessions.id }).get();
      const rows = [...session.climbs]
        .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
        .map((climb) => ({ sessionId: id, ...climbValues(climb) }));
      // Chunked to stay under SQLite's bound-parameter limit.
      for (let i = 0; i < rows.length; i += 500) {
        tx.insert(climbs).values(rows.slice(i, i + 500)).run();
      }
    }
  });
}

/** Oldest-first sessions with oldest-first climbs — the export order. */
export function listSessionsForExport(db: Conn): SessionWithClimbs[] {
  return listSessions(db)
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    .map((s) => ({ ...s, climbs: [...s.climbs].reverse() }));
}

