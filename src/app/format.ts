/**
 * Pure formatters for session and climb times. Safe to import from server
 * components; only call the date formatters client-side (see useHydrated).
 */

export const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

export const sessionDateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

export const timeFormat = new Intl.DateTimeFormat("en-US", { timeStyle: "short" });

/** "2h 05m", "45m" — a session's length, rounded down to the minute. */
export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${hours}h ${String(rest).padStart(2, "0")}m` : `${rest}m`;
}

/** "6:12 PM – 8:40 PM · 2h 28m", or "Since 6:12 PM" for a session in progress. */
export function formatSessionSpan(startedAt: Date, endedAt: Date | null): string {
  if (endedAt === null) return `Since ${timeFormat.format(startedAt)}`;
  const span = `${timeFormat.format(startedAt)} – ${timeFormat.format(endedAt)}`;
  return `${span} · ${formatDuration(endedAt.getTime() - startedAt.getTime())}`;
}

/** "1 climb", "7 climbs". */
export function climbCount(n: number): string {
  return `${n} ${n === 1 ? "climb" : "climbs"}`;
}
