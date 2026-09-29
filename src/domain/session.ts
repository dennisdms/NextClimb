import type { Ascent } from "./ascent";
import { DISCIPLINES, type Discipline } from "./discipline";
import { type Grade, gradeOrder } from "./grades";

/**
 * A Session is one visit to the wall (CONTEXT.md, ADR-0005). It is started
 * before any ascent can be logged and ended afterwards; `endedAt` is `null`
 * while it is still active.
 */
export type Session = {
  startedAt: Date;
  endedAt: Date | null;
};

/**
 * Ascents further apart than this belong to different sessions when sessions
 * have to be inferred (the 0001 migration backfill, legacy CSV import, seeding).
 * Mirrored as 14400000 in drizzle/0001_sessions.sql.
 */
export const SESSION_GAP_MS = 4 * 60 * 60 * 1000;

/**
 * Group ascents into inferred sessions: sorted chronologically, a new group
 * starts whenever the gap to the previous ascent exceeds `gapMs`. Groups come
 * back oldest-first, each sorted oldest-first. Gap-based rather than per
 * calendar day, so a late evening session is never split at midnight.
 */
export function groupIntoSessions<T extends Pick<Ascent, "timestamp">>(
  ascents: readonly T[],
  gapMs: number = SESSION_GAP_MS,
): T[][] {
  const sorted = [...ascents].sort(
    (a, b) => a.timestamp.getTime() - b.timestamp.getTime(),
  );
  const groups: T[][] = [];
  let previous: number | null = null;
  for (const ascent of sorted) {
    const time = ascent.timestamp.getTime();
    if (previous === null || time - previous > gapMs) {
      groups.push([]);
    }
    groups[groups.length - 1].push(ascent);
    previous = time;
  }
  return groups;
}

/**
 * The bounds a session should have given its ascents. The start only ever
 * moves earlier — to cover an ascent backdated before the session was started —
 * and an ended session ends at its last ascent. A session without ascents
 * keeps the bounds it has.
 */
export function fitBounds(
  session: Session,
  ascents: readonly Pick<Ascent, "timestamp">[],
): Session {
  if (ascents.length === 0) {
    return { startedAt: session.startedAt, endedAt: session.endedAt };
  }
  const times = ascents.map((a) => a.timestamp.getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  return {
    startedAt: new Date(Math.min(session.startedAt.getTime(), first)),
    endedAt: session.endedAt === null ? null : new Date(last),
  };
}

export type DisciplineSummary = {
  discipline: Discipline;
  count: number;
  /** Hardest grade sent, by true grade ordering (never a string sort). */
  hardest: Grade;
};

export type SessionSummary = {
  total: number;
  /** Only disciplines climbed in the session, in canonical DISCIPLINES order. */
  disciplines: DisciplineSummary[];
};

/** Per-discipline counts and hardest grades for one session's ascents. */
export function summarizeSession(ascents: readonly Ascent[]): SessionSummary {
  const disciplines: DisciplineSummary[] = [];
  for (const discipline of DISCIPLINES) {
    const scoped = ascents.filter((a) => a.discipline === discipline);
    if (scoped.length === 0) continue;
    const hardest = scoped.reduce((best, a) =>
      gradeOrder(discipline, a.grade) > gradeOrder(discipline, best.grade) ? a : best,
    ).grade;
    disciplines.push({ discipline, count: scoped.length, hardest });
  }
  return { total: ascents.length, disciplines };
}

export type ClimbPace = {
  /** When the latest climb was logged, or null before the first. */
  lastAt: Date | null;
  /** Mean gap between consecutive climbs, or null with fewer than two. */
  averageGapMs: number | null;
};

/**
 * The climbing pace of a session: its latest climb, and the average time
 * between climbs. Consecutive gaps sum to last − first, so their mean is that
 * span over the number of gaps; order and backdating don't matter.
 */
export function climbPace(ascents: readonly Pick<Ascent, "timestamp">[]): ClimbPace {
  if (ascents.length === 0) return { lastAt: null, averageGapMs: null };
  const times = ascents.map((a) => a.timestamp.getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  return {
    lastAt: new Date(last),
    averageGapMs: ascents.length < 2 ? null : (last - first) / (ascents.length - 1),
  };
}
