/**
 * Time bucketing for the over-time charts. Both the max-grade view (ticket 03)
 * and the volume view (ticket 04) group ascents into periods, and they must
 * bucket identically so the two charts read consistently — so the definition of
 * a period lives here, in one place, rather than in each view.
 *
 * All arithmetic is in the viewer's local time, so a "week" or "month" lines up
 * with the calendar the single user actually climbs by (CONTEXT.md, ADR-0002).
 */
export const PERIODS = ["day", "week", "month"] as const;

export type Period = (typeof PERIODS)[number];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * The start instant of the period containing `date`. Days are themselves;
 * weeks start on Monday; months on the 1st. Returned as a local-midnight Date
 * so it is a stable bucket anchor.
 */
export function startOfPeriod(date: Date, period: Period): Date {
  const y = date.getFullYear();
  const m = date.getMonth();
  if (period === "month") {
    return new Date(y, m, 1);
  }
  if (period === "day") {
    return new Date(y, m, date.getDate());
  }
  // Monday-based week: getDay() is 0=Sun..6=Sat; days back to Monday is (day+6)%7.
  const daysFromMonday = (date.getDay() + 6) % 7;
  return new Date(y, m, date.getDate() - daysFromMonday);
}

/**
 * A stable string key for the bucket `date` falls in — used to group ascents.
 * Month: `"YYYY-MM"`; week: the Monday's date `"YYYY-MM-DD"`.
 */
export function periodKey(date: Date, period: Period): string {
  const start = startOfPeriod(date, period);
  const base = `${start.getFullYear()}-${pad(start.getMonth() + 1)}`;
  return period === "month" ? base : `${base}-${pad(start.getDate())}`;
}

/** The bucket start immediately after `start` (one day / week / month later). */
function nextPeriod(start: Date, period: Period): Date {
  if (period === "month") {
    return new Date(start.getFullYear(), start.getMonth() + 1, 1);
  }
  const step = period === "day" ? 1 : 7;
  return new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + step,
  );
}

/**
 * Every bucket start from the period containing `from` through the one
 * containing `to`, inclusive and gap-free. Charts iterate this so empty periods
 * appear on the axis (as a zero bar or a break in the line) instead of being
 * silently skipped. Returns `[]` if `to` precedes `from`.
 */
export function enumeratePeriods(from: Date, to: Date, period: Period): Date[] {
  const end = startOfPeriod(to, period);
  const out: Date[] = [];
  let cursor = startOfPeriod(from, period);
  // Guard against a reversed range; also caps runaway loops on bad input.
  while (cursor.getTime() <= end.getTime()) {
    out.push(cursor);
    cursor = nextPeriod(cursor, period);
  }
  return out;
}

const MONTH_LABEL = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});
const WEEK_LABEL = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

/** Short axis label for a bucket start: `"Aug 2026"` / `"Aug 4"`. */
export function formatPeriod(start: Date, period: Period): string {
  return period === "month"
    ? MONTH_LABEL.format(start)
    : WEEK_LABEL.format(start);
}
