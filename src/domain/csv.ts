import type { Ascent } from "./ascent";

const CSV_HEADER = "timestamp,discipline,grade";

/**
 * Serialize ascents to CSV, in whatever order they're given (callers decide
 * ordering — this only formats). Timestamps are ISO 8601 for an unambiguous,
 * round-trippable export.
 */
export function ascentsToCsv(ascents: readonly Ascent[]): string {
  const rows = ascents.map((ascent) =>
    [ascent.timestamp.toISOString(), ascent.discipline, ascent.grade]
      .map(csvField)
      .join(","),
  );
  return [CSV_HEADER, ...rows].map((line) => `${line}\r\n`).join("");
}

/** Quote a field only if it needs it (RFC 4180). */
function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
