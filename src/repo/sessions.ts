import { desc, eq, isNull } from "drizzle-orm";
import { ascents, sessions } from "@/db/schema";
import type { SessionWithAscents } from "@/domain/csv";
import { fitBounds } from "@/domain/session";
import {
  type Conn,
  type Db,
  type StoredSession,
  type StoredSessionWithAscents,
  toStoredAscent,
  toStoredSession,
} from "./rows";

export type { StoredSession, StoredSessionWithAscents } from "./rows";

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
    const row = tx.insert(sessions).values({ startedAt: now, endedAt: null }).returning().get();
    return toStoredSession(row);
  });
}

/**
 * End a session at the time of its last ascent. A session ended without any
 * ascents has nothing to record, so it is discarded instead. Ending an already
 * ended session changes nothing.
 */
export function endSession(db: Db, id: number): "ended" | "discarded" | "missing" {
  return db.transaction((tx) => {
    const row = tx.select().from(sessions).where(eq(sessions.id, id)).get();
    if (!row) return "missing";
    if (row.endedAt !== null) return "ended";
    const count = tx.select({ id: ascents.id }).from(ascents).where(eq(ascents.sessionId, id)).all().length;
    if (count === 0) {
      deleteSession(tx, id);
      return "discarded";
    }
    // Any non-null end marks it ended; refitSession sets it to the last ascent.
    tx.update(sessions).set({ endedAt: row.startedAt }).where(eq(sessions.id, id)).run();
    refitSession(tx, id);
    return "ended";
  });
}

/** Permanently remove a session and (by cascade) all of its ascents. */
export function deleteSession(db: Conn, id: number): void {
  db.delete(sessions).where(eq(sessions.id, id)).run();
}

/**
 * Re-derive a session's bounds from its ascents (see `fitBounds`): after an
 * ascent is added, removed or restored. Returns the session as it now stands,
 * or `null` if it doesn't exist.
 */
export function refitSession(db: Conn, id: number): StoredSession | null {
  const row = db.select().from(sessions).where(eq(sessions.id, id)).get();
  if (!row) return null;
  const times = db
    .select({ timestamp: ascents.timestamp })
    .from(ascents)
    .where(eq(ascents.sessionId, id))
    .all();
  const fitted = fitBounds(toStoredSession(row), times);
  db.update(sessions).set(fitted).where(eq(sessions.id, id)).run();
  return { id, ...fitted };
}

/**
 * Every session with its ascents: the active session first, then the rest
 * newest first. Ascents within a session are newest first.
 */
export function listSessions(db: Conn): StoredSessionWithAscents[] {
  const sessionRows = db.select().from(sessions).orderBy(desc(sessions.startedAt), desc(sessions.id)).all();
  const ascentRows = db.select().from(ascents).orderBy(desc(ascents.timestamp), desc(ascents.id)).all();

  const bySession = new Map<number, StoredSessionWithAscents>();
  for (const row of sessionRows) {
    bySession.set(row.id, { ...toStoredSession(row), ascents: [] });
  }
  for (const row of ascentRows) {
    bySession.get(row.sessionId)?.ascents.push(toStoredAscent(row));
  }
  const list = [...bySession.values()];
  return [...list.filter((s) => s.endedAt === null), ...list.filter((s) => s.endedAt !== null)];
}

/** One session with its ascents (newest first), or `null` if it doesn't exist. */
export function getSession(db: Conn, id: number): StoredSessionWithAscents | null {
  const row = db.select().from(sessions).where(eq(sessions.id, id)).get();
  if (!row) return null;
  const ascentRows = db
    .select()
    .from(ascents)
    .where(eq(ascents.sessionId, id))
    .orderBy(desc(ascents.timestamp), desc(ascents.id))
    .all();
  return { ...toStoredSession(row), ascents: ascentRows.map(toStoredAscent) };
}

/**
 * Replace every session and ascent with `imported`, atomically: on any failure
 * the previous data is left untouched. Bounds are re-fitted to the imported
 * ascents, so a hand-edited file can't produce a session that disagrees with
 * its own climbs. At most one imported session may be active.
 */
export function replaceAllSessions(db: Db, imported: readonly SessionWithAscents[]): void {
  if (imported.filter((s) => s.endedAt === null).length > 1) {
    throw new Error("At most one session can be in progress.");
  }
  db.transaction((tx) => {
    tx.delete(ascents).run();
    tx.delete(sessions).run();
    const ordered = [...imported].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
    for (const session of ordered) {
      const bounds = fitBounds(session, session.ascents);
      const { id } = tx.insert(sessions).values(bounds).returning({ id: sessions.id }).get();
      const rows = [...session.ascents]
        .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
        .map((a) => ({ sessionId: id, timestamp: a.timestamp, discipline: a.discipline, grade: a.grade }));
      // Chunked to stay under SQLite's bound-parameter limit.
      for (let i = 0; i < rows.length; i += 500) {
        tx.insert(ascents).values(rows.slice(i, i + 500)).run();
      }
    }
  });
}

/** Oldest-first sessions with oldest-first ascents — the export order. */
export function listSessionsForExport(db: Conn): SessionWithAscents[] {
  return listSessions(db)
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    .map((s) => ({ ...s, ascents: [...s.ascents].reverse() }));
}

