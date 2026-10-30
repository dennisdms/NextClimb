import type { Climb } from "./climb";
import { DISCIPLINES, type Discipline } from "./discipline";
import { type Grade, gradeOrder, gradesFor } from "./grades";
import {
  type AscentOutcome,
  isAscent,
  OUTCOMES,
  type Outcome,
  outcomeRank,
  totalOutcomes,
  zeroOutcomeCounts,
} from "./outcome";
import {
  enumeratePeriods,
  formatPeriod,
  type Period,
  periodKey,
  startOfPeriod,
} from "./period";

/**
 * Read-time aggregations over the flat climb list. Per ADR-0003 the store keeps
 * no derived columns, so the chart views reduce climbs in application code
 * here, where grade *ordering* is available. Every function is pure and takes an
 * already-loaded climb list, so it runs identically on the server or client and
 * is unit-tested without a database. The dataset is one user's (ADR-0002), so
 * reducing it in memory is trivially cheap.
 */

/** Selectable look-back windows for the grade pyramid (ticket 02). */
export const TIME_WINDOWS = ["today", "30d", "1y", "all"] as const;

export type TimeWindow = (typeof TIME_WINDOWS)[number];

const WINDOW_DAYS: Record<Exclude<TimeWindow, "all" | "today">, number> = {
  "30d": 30,
  "1y": 365,
};

const WINDOW_LABELS: Record<TimeWindow, string> = {
  today: "Today",
  "30d": "Last 30 days",
  "1y": "Last year",
  all: "All time",
};

export function timeWindowLabel(window: TimeWindow): string {
  return WINDOW_LABELS[window];
}

/**
 * Keep only climbs at or after the window's cut-off (measured back from `now`).
 * `"today"` cuts off at local midnight rather than 24 hours back, so it matches
 * the calendar day the viewer is climbing on. `"all"` returns every climb. The
 * result preserves input order.
 */
export function withinWindow(
  climbs: readonly Climb[],
  window: TimeWindow,
  now: Date = new Date(),
): Climb[] {
  if (window === "all") {
    return [...climbs];
  }
  const cutoff =
    window === "today"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
      : now.getTime() - WINDOW_DAYS[window] * 24 * 60 * 60 * 1000;
  return climbs.filter((c) => c.timestamp.getTime() >= cutoff);
}

/**
 * The grade ordinal of a discipline's hardest ascent among `climbs`, or -1
 * when it has none. Attempts never count (ADR-0006).
 */
export function hardestAscentOrder(climbs: readonly Climb[], discipline: Discipline): number {
  let hardest = -1;
  for (const climb of climbs) {
    if (climb.discipline !== discipline || !isAscent(climb)) continue;
    hardest = Math.max(hardest, gradeOrder(discipline, climb.grade));
  }
  return hardest;
}

export type PyramidBar = {
  grade: Grade;
  /** Every climb at this grade, attempts included. */
  count: number;
  /** Climbs at this grade per outcome; they sum to `count`. */
  counts: Record<Outcome, number>;
  isTarget: boolean;
};

/**
 * Count of climbs per grade for one discipline, in scale order, broken down by
 * outcome (ticket 02, ADR-0006). Only one discipline's grades are counted,
 * because grades on different scales are not comparable and cannot share an
 * axis. Grades between the easiest and hardest climbed are included even at
 * zero, so the pyramid's shape (a broad base narrowing upward) is visible
 * instead of collapsing out the gaps. Returns `[]` when the discipline has no
 * climbs.
 *
 * The row one grade above the hardest *ascent* is the `isTarget` bar — the next
 * grade to top. It is appended (at count 0) when nothing has been climbed
 * there; when attempts already reach it, that existing row is flagged instead.
 * There is no target when the hardest ascent is the scale ceiling, or when the
 * discipline has only attempts.
 */
export function gradePyramid(
  climbs: readonly Climb[],
  discipline: Discipline,
): PyramidBar[] {
  const scale = gradesFor(discipline);
  const counts = scale.map(() => zeroOutcomeCounts());
  let lowest = scale.length;
  let highest = -1;

  for (const climb of climbs) {
    if (climb.discipline !== discipline) continue;
    const order = gradeOrder(discipline, climb.grade);
    counts[order][climb.outcome] += 1;
    if (order < lowest) lowest = order;
    if (order > highest) highest = order;
  }

  if (highest === -1) return [];

  const hardest = hardestAscentOrder(climbs, discipline);
  const target = hardest === -1 || hardest === scale.length - 1 ? -1 : hardest + 1;
  const top = Math.max(highest, target);
  const bars: PyramidBar[] = [];
  for (let i = lowest; i <= top; i++) {
    const count = totalOutcomes(counts[i]);
    bars.push({ grade: scale[i], count, counts: counts[i], isTarget: i === target });
  }
  return bars;
}

export type MaxGradePoint = {
  /** Bucket start (drives ordering and the axis label). */
  start: Date;
  label: string;
  /** Hardest grade topped in the period, or `null` when nothing was topped. */
  grade: Grade | null;
  /** That grade's ordinal within the discipline, or `null` — the plotted value. */
  order: number | null;
  /** How that hardest climb went (the best, on a tie), or `null`. */
  outcome: AscentOutcome | null;
};

/**
 * The hardest ascent in each period for one discipline (ticket 03). Attempts
 * never count (ADR-0006). "Hardest" is computed from true grade ordering, never
 * a string sort; between equally hard ascents the better outcome is reported
 * (flash, then send, then repeat). Periods run gap-free from the first to the
 * last ascent of the discipline; a period with no ascents yields `grade: null`
 * so the line can break there rather than interpolate a misleading climb
 * between two real points. Returns `[]` when the discipline has no ascents.
 */
export function maxGradePerPeriod(
  climbs: readonly Climb[],
  discipline: Discipline,
  period: Period,
): MaxGradePoint[] {
  const scoped = climbs.filter(isAscent).filter((c) => c.discipline === discipline);
  if (scoped.length === 0) return [];

  // Hardest (ordinal, outcome) seen in each bucket, keyed by the bucket.
  const maxByBucket = new Map<string, { order: number; outcome: AscentOutcome }>();
  let min = scoped[0].timestamp;
  let max = scoped[0].timestamp;
  for (const climb of scoped) {
    const key = periodKey(climb.timestamp, period);
    const order = gradeOrder(discipline, climb.grade);
    const outcome = climb.outcome;
    const current = maxByBucket.get(key);
    if (
      current === undefined ||
      order > current.order ||
      (order === current.order && outcomeRank(outcome) > outcomeRank(current.outcome))
    ) {
      maxByBucket.set(key, { order, outcome });
    }
    if (climb.timestamp.getTime() < min.getTime()) min = climb.timestamp;
    if (climb.timestamp.getTime() > max.getTime()) max = climb.timestamp;
  }

  const scale = gradesFor(discipline);
  return enumeratePeriods(min, max, period).map((start) => {
    const best = maxByBucket.get(periodKey(start, period));
    return {
      start,
      label: formatPeriod(start, period),
      grade: best ? scale[best.order] : null,
      order: best?.order ?? null,
      outcome: best?.outcome ?? null,
    };
  });
}

/** The data key of one discipline × outcome band in a `VolumePoint`. */
export type VolumeKey = `${Discipline}:${Outcome}`;

export function volumeKey(discipline: Discipline, outcome: Outcome): VolumeKey {
  return `${discipline}:${outcome}`;
}

/**
 * A period's climb counts, broken out per discipline and outcome so the volume
 * bars can stack one mark per outcome within each discipline's band. Every
 * key is always present (unselected disciplines stay 0), so a `<Bar>` for any
 * band resolves a value on every point.
 */
export type VolumePoint = { start: Date; label: string } & Record<VolumeKey, number>;

const zeroCounts = (): Record<VolumeKey, number> =>
  Object.fromEntries(
    DISCIPLINES.flatMap((d) => OUTCOMES.map((o) => [volumeKey(d, o), 0])),
  ) as Record<VolumeKey, number>;

/**
 * Climbs per period, split by discipline and outcome (ticket 04), independent
 * of grade. Attempts count: volume is time on the wall, not just tops. Only the
 * chosen disciplines are counted. Buckets use the same period definition as
 * `maxGradePerPeriod`, so the two charts line up. Empty periods appear with
 * all-zero counts (a gap in the bars). Returns `[]` when nothing matches.
 */
export function volumePerPeriod(
  climbs: readonly Climb[],
  disciplines: readonly Discipline[],
  period: Period,
): VolumePoint[] {
  const included = new Set(disciplines);
  const scoped = climbs.filter((c) => included.has(c.discipline));
  if (scoped.length === 0) return [];

  const countsByBucket = new Map<string, Record<VolumeKey, number>>();
  let min = scoped[0].timestamp;
  let max = scoped[0].timestamp;
  for (const climb of scoped) {
    const key = periodKey(climb.timestamp, period);
    let counts = countsByBucket.get(key);
    if (counts === undefined) {
      counts = zeroCounts();
      countsByBucket.set(key, counts);
    }
    counts[volumeKey(climb.discipline, climb.outcome)] += 1;
    if (climb.timestamp.getTime() < min.getTime()) min = climb.timestamp;
    if (climb.timestamp.getTime() > max.getTime()) max = climb.timestamp;
  }

  return enumeratePeriods(min, max, period).map((start) => ({
    start,
    label: formatPeriod(start, period),
    ...(countsByBucket.get(periodKey(start, period)) ?? zeroCounts()),
  }));
}
