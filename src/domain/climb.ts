import { type Discipline, isDiscipline } from "./discipline";
import { type Grade, isValidGrade } from "./grades";
import { isOutcome, type Outcome } from "./outcome";

/**
 * A Climb is a single logged indoor climb: exactly
 * `{ timestamp, discipline, grade, outcome }` (see CONTEXT.md and ADR-0006).
 * A Climb whose outcome is not an attempt is an Ascent (see `isAscent`).
 */
export type Climb = {
  timestamp: Date;
  discipline: Discipline;
  grade: Grade;
  outcome: Outcome;
};

export type ParseResult =
  | { ok: true; value: Climb }
  | { ok: false; error: string };

type RawClimbInput = {
  discipline?: unknown;
  grade?: unknown;
  timestamp?: unknown;
  outcome?: unknown;
};

/**
 * Validate untrusted input (e.g. a submitted form) into a valid Climb. Returns
 * a discriminated result rather than throwing, so callers can render the error.
 * Any extra fields are dropped: the model has room for nothing but the four.
 */
export function parseClimbInput(raw: RawClimbInput): ParseResult {
  const { discipline, grade, timestamp, outcome } = raw;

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

  if (!isOutcome(outcome)) {
    return { ok: false, error: "Pick how the climb went." };
  }

  return { ok: true, value: { timestamp: when, discipline, grade, outcome } };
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
