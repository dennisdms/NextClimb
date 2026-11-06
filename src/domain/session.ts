import type { Climb } from "./climb";
import { DISCIPLINES, type Discipline } from "./discipline";
import { type Grade, gradesFor } from "./grades";
import { type Outcome, zeroOutcomeCounts } from "./outcome";
import { hardestAscentOrder } from "./stats";

/**
 * A Session is one visit to the wall (CONTEXT.md, ADR-0005). It is started
 * before any climb can be logged and ended afterwards; `endedAt` is `null`
 * while it is still active.
 */
export type Session = {
  startedAt: Date;
  endedAt: Date | null;
};

/**
 * The bounds a session should have given its climbs. The start only ever
 * moves earlier — to cover a climb backdated before the session was started —
 * and an ended session ends at its last climb. A session without climbs
 * keeps the bounds it has.
 */
export function fitBounds(
  session: Session,
  climbs: readonly Pick<Climb, "timestamp">[],
): Session {
  if (climbs.length === 0) {
    return { startedAt: session.startedAt, endedAt: session.endedAt };
  }
  const times = climbs.map((c) => c.timestamp.getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  return {
    startedAt: new Date(Math.min(session.startedAt.getTime(), first)),
    endedAt: session.endedAt === null ? null : new Date(last),
  };
}

export type DisciplineSummary = {
  discipline: Discipline;
  /** Every climb in the discipline, attempts included. */
  count: number;
  /** Climbs per outcome. */
  outcomes: Record<Outcome, number>;
  /**
   * Hardest grade topped (ascents only, by true grade ordering — never a string
   * sort), or `null` when the discipline has only attempts.
   */
  hardest: Grade | null;
};

export type SessionSummary = {
  total: number;
  /** Only disciplines climbed in the session, in canonical DISCIPLINES order. */
  disciplines: DisciplineSummary[];
};

/** Per-discipline counts and hardest grades for one session's climbs. */
export function summarizeSession(climbs: readonly Climb[]): SessionSummary {
  const disciplines: DisciplineSummary[] = [];
  for (const discipline of DISCIPLINES) {
    const scoped = climbs.filter((c) => c.discipline === discipline);
    if (scoped.length === 0) continue;
    const outcomes = zeroOutcomeCounts();
    for (const climb of scoped) outcomes[climb.outcome] += 1;
    const order = hardestAscentOrder(scoped, discipline);
    const hardest = order === -1 ? null : gradesFor(discipline)[order];
    disciplines.push({ discipline, count: scoped.length, outcomes, hardest });
  }
  return { total: climbs.length, disciplines };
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
export function climbPace(climbs: readonly Pick<Climb, "timestamp">[]): ClimbPace {
  if (climbs.length === 0) return { lastAt: null, averageGapMs: null };
  const times = climbs.map((c) => c.timestamp.getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  return {
    lastAt: new Date(last),
    averageGapMs: climbs.length < 2 ? null : (last - first) / (climbs.length - 1),
  };
}

/** Local midnight at the start of `date`'s calendar day. */
function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Rest days since a session: whole calendar days, in local time, between its
 * end (its start while still open) and `now`. 0 means it was today; a session
 * ending at 23:00 is 1 day ago at 01:00, because rest is counted in nights.
 */
export function restDays(session: Session, now: Date): number {
  const last = session.endedAt ?? session.startedAt;
  // Round, not floor: a DST day is 23 or 25 hours long.
  return Math.max(0, Math.round((startOfDay(now) - startOfDay(last)) / 86_400_000));
}

export type MonthTotals = {
  sessions: number;
  climbs: number;
  /** Total time on the wall: the sum of the sessions' lengths. */
  durationMs: number;
};

/**
 * The ended sessions that started in `now`'s local calendar month, totalled.
 * A session in progress isn't counted until it ends.
 */
export function monthTotals(
  sessions: readonly (Session & { climbs: number })[],
  now: Date,
): MonthTotals {
  const totals: MonthTotals = { sessions: 0, climbs: 0, durationMs: 0 };
  for (const s of sessions) {
    if (s.endedAt === null) continue;
    if (s.startedAt.getFullYear() !== now.getFullYear() || s.startedAt.getMonth() !== now.getMonth()) continue;
    totals.sessions += 1;
    totals.climbs += s.climbs;
    totals.durationMs += s.endedAt.getTime() - s.startedAt.getTime();
  }
  return totals;
}

/** Minutes an idle session runs before auto-ending (ADR-0007); `null` is off. */
export type AutoEndMinutes = number | null;

export const AUTO_END_OPTIONS: readonly AutoEndMinutes[] = [30, 60, 120, 180, 240, null];

export const DEFAULT_AUTO_END_MINUTES: AutoEndMinutes = 60;

/** `undefined` unless `raw` is one of the options. */
export function parseAutoEnd(raw: unknown): AutoEndMinutes | undefined {
  if (raw === "off" || raw === null) return null;
  const minutes = typeof raw === "string" ? Number(raw) : raw;
  return AUTO_END_OPTIONS.includes(minutes as number) ? (minutes as number) : undefined;
}

/**
 * When an active session auto-ends: `minutes` after the latest of its start,
 * last write and climbs. Climb times cover sessions without `lastActiveAt`.
 */
export function autoEndAt(
  session: Session & { lastActiveAt: Date | null },
  climbs: readonly Pick<Climb, "timestamp">[],
  minutes: AutoEndMinutes,
): Date | null {
  if (minutes === null) return null;
  const times = [session.startedAt, session.lastActiveAt, ...climbs.map((c) => c.timestamp)]
    .filter((d) => d !== null)
    .map((d) => d.getTime());
  return new Date(Math.max(...times) + minutes * 60_000);
}
