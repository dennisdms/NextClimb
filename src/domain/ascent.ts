import { type Discipline, isDiscipline } from "./discipline";
import { type Grade, isValidGrade } from "./grades";

/**
 * An Ascent is a single successful indoor climb: exactly
 * `{ timestamp, discipline, grade }` (see CONTEXT.md and ADR-0001). There is no
 * outcome/attempt concept — the record existing *is* the success.
 */
export type Ascent = {
  timestamp: Date;
  discipline: Discipline;
  grade: Grade;
};

export type ParseResult =
  | { ok: true; value: Ascent }
  | { ok: false; error: string };

type RawAscentInput = {
  discipline?: unknown;
  grade?: unknown;
  timestamp?: unknown;
};

/**
 * Validate untrusted input (e.g. a submitted form) into a valid Ascent. Returns
 * a discriminated result rather than throwing, so callers can render the error.
 * Any extra fields are dropped: the model has room for nothing but the three.
 */
export function parseAscentInput(raw: RawAscentInput): ParseResult {
  const { discipline, grade, timestamp } = raw;

  if (!isDiscipline(discipline)) {
    return { ok: false, error: "Pick a discipline." };
  }

  if (typeof grade !== "string" || !isValidGrade(discipline, grade)) {
    return {
      ok: false,
      error: `"${String(grade)}" is not a valid ${discipline} grade.`,
    };
  }

  const when = toDate(timestamp);
  if (when === null) {
    return { ok: false, error: "Enter a valid date and time." };
  }

  return { ok: true, value: { timestamp: when, discipline, grade } };
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}
