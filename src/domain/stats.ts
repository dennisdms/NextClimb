import type { Ascent } from "./ascent";
import { DISCIPLINES, type Discipline } from "./discipline";
import { type Grade, gradeOrder, gradesFor } from "./grades";
import {
  enumeratePeriods,
  formatPeriod,
  type Period,
  periodKey,
  startOfPeriod,
} from "./period";

/**
 * Read-time aggregations over the flat ascent list. Per ADR-0003 the store keeps
 * no derived columns, so the chart views reduce ascents in application code
 * here, where grade *ordering* is available. Every function is pure and takes an
 * already-loaded ascent list, so it runs identically on the server or client and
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
 * Keep only ascents at or after the window's cut-off (measured back from `now`).
 * `"today"` cuts off at local midnight rather than 24 hours back, so it matches
 * the calendar day the viewer is climbing on. `"all"` returns every ascent. The
 * result preserves input order.
 */
export function withinWindow(
  ascents: readonly Ascent[],
  window: TimeWindow,
  now: Date = new Date(),
): Ascent[] {
  if (window === "all") {
    return [...ascents];
  }
  const cutoff =
    window === "today"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
      : now.getTime() - WINDOW_DAYS[window] * 24 * 60 * 60 * 1000;
  return ascents.filter((a) => a.timestamp.getTime() >= cutoff);
}

export type PyramidBar = { grade: Grade; count: number; isTarget: boolean };

/**
 * Count of ascents per grade for one discipline, in scale order (ticket 02).
 * Only one discipline's grades are counted, because grades on different scales
 * are not comparable and cannot share an axis. Grades between the easiest and
 * hardest sent are included even at zero, so the pyramid's shape (a broad base
 * narrowing upward) is visible instead of collapsing out the gaps. Returns `[]`
 * when the discipline has no ascents.
 *
 * The row one grade above the hardest send is appended as the `isTarget` bar —
 * the next grade to aim for — always at count 0, so the view can flag it. It is
 * omitted when the hardest send is already the scale ceiling (no grade above).
 */
export function gradePyramid(
  ascents: readonly Ascent[],
  discipline: Discipline,
): PyramidBar[] {
  const scale = gradesFor(discipline);
  const counts = new Array<number>(scale.length).fill(0);
  let lowest = scale.length;
  let highest = -1;

  for (const ascent of ascents) {
    if (ascent.discipline !== discipline) continue;
    const order = gradeOrder(discipline, ascent.grade);
    counts[order] += 1;
    if (order < lowest) lowest = order;
    if (order > highest) highest = order;
  }

  if (highest === -1) return [];

  const top = Math.min(highest + 1, scale.length - 1);
  const bars: PyramidBar[] = [];
  for (let i = lowest; i <= top; i++) {
    bars.push({ grade: scale[i], count: counts[i], isTarget: i > highest });
  }
  return bars;
}

export type MaxGradePoint = {
  /** Bucket start (drives ordering and the axis label). */
  start: Date;
  label: string;
  /** Hardest grade sent in the period, or `null` when nothing was sent. */
  grade: Grade | null;
  /** That grade's ordinal within the discipline, or `null` — the plotted value. */
  order: number | null;
};

/**
 * The hardest send in each period for one discipline (ticket 03). "Hardest" is
 * computed from true grade ordering, never a string sort. Periods run gap-free
 * from the first to the last ascent of the discipline; a period with no ascents
 * yields `grade: null` so the line can break there rather than interpolate a
 * misleading climb between two real points. Returns `[]` when the discipline has
 * no ascents.
 */
export function maxGradePerPeriod(
  ascents: readonly Ascent[],
  discipline: Discipline,
  period: Period,
): MaxGradePoint[] {
  const scoped = ascents.filter((a) => a.discipline === discipline);
  if (scoped.length === 0) return [];

  // Hardest ordinal seen in each bucket, keyed by the bucket.
  const maxByBucket = new Map<string, number>();
  let min = scoped[0].timestamp;
  let max = scoped[0].timestamp;
  for (const ascent of scoped) {
    const key = periodKey(ascent.timestamp, period);
    const order = gradeOrder(discipline, ascent.grade);
    const current = maxByBucket.get(key);
    if (current === undefined || order > current) {
      maxByBucket.set(key, order);
    }
    if (ascent.timestamp.getTime() < min.getTime()) min = ascent.timestamp;
    if (ascent.timestamp.getTime() > max.getTime()) max = ascent.timestamp;
  }

  const scale = gradesFor(discipline);
  return enumeratePeriods(min, max, period).map((start) => {
    const order = maxByBucket.get(periodKey(start, period)) ?? null;
    return {
      start,
      label: formatPeriod(start, period),
      grade: order === null ? null : scale[order],
      order,
    };
  });
}

/**
 * A period's ascent counts, broken out per discipline so the volume bars can
 * stack by discipline. Every discipline is always keyed (unselected ones stay 0),
 * so a `<Bar>` for any discipline resolves a value on every point.
 */
export type VolumePoint = { start: Date; label: string } & Record<
  Discipline,
  number
>;

const zeroCounts = (): Record<Discipline, number> =>
  Object.fromEntries(DISCIPLINES.map((d) => [d, 0])) as Record<
    Discipline,
    number
  >;

/**
 * Ascents per period, split by discipline (ticket 04), independent of grade.
 * Only the chosen disciplines are counted; each period carries a per-discipline
 * breakdown so the chart stacks one color band per discipline. Buckets use the
 * same period definition as `maxGradePerPeriod`, so the two charts line up. Empty
 * periods appear with all-zero counts (a gap in the bars). Returns `[]` when
 * nothing matches.
 */
export function volumePerPeriod(
  ascents: readonly Ascent[],
  disciplines: readonly Discipline[],
  period: Period,
): VolumePoint[] {
  const included = new Set(disciplines);
  const scoped = ascents.filter((a) => included.has(a.discipline));
  if (scoped.length === 0) return [];

  const countsByBucket = new Map<string, Record<Discipline, number>>();
  let min = scoped[0].timestamp;
  let max = scoped[0].timestamp;
  for (const ascent of scoped) {
    const key = periodKey(ascent.timestamp, period);
    let counts = countsByBucket.get(key);
    if (counts === undefined) {
      counts = zeroCounts();
      countsByBucket.set(key, counts);
    }
    counts[ascent.discipline] += 1;
    if (ascent.timestamp.getTime() < min.getTime()) min = ascent.timestamp;
    if (ascent.timestamp.getTime() > max.getTime()) max = ascent.timestamp;
  }

  return enumeratePeriods(min, max, period).map((start) => ({
    start,
    label: formatPeriod(start, period),
    ...(countsByBucket.get(periodKey(start, period)) ?? zeroCounts()),
  }));
}
