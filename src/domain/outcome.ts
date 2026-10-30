/**
 * How a Climb went — one of exactly four values (see CONTEXT.md, ADR-0006).
 * Listed weakest to strongest, which is also the order outcomes stack in every
 * chart (attempt at the bottom, flash on top).
 */
export const OUTCOMES = ["attempt", "repeat", "send", "flash"] as const;

export type Outcome = (typeof OUTCOMES)[number];

/** The outcomes that make a Climb an Ascent: everything but an attempt. */
export type AscentOutcome = Exclude<Outcome, "attempt">;

/** The ascent outcomes, weakest to strongest. */
export const ASCENT_OUTCOMES = OUTCOMES.filter((o): o is AscentOutcome => o !== "attempt");

/** Every outcome strongest first — the log buttons' and every breakdown's order. */
export const STRONGEST_FIRST: readonly Outcome[] = [...OUTCOMES].reverse();

export function isOutcome(value: unknown): value is Outcome {
  return typeof value === "string" && (OUTCOMES as readonly string[]).includes(value);
}

/** Whether a climb topped out (flash, send, or repeat) — i.e. is an Ascent. */
export function isAscent<T extends { outcome: Outcome }>(climb: T): climb is T & { outcome: AscentOutcome } {
  return climb.outcome !== "attempt";
}

/**
 * Rank of an outcome among ascents, for breaking ties between equally hard
 * climbs: flash beats send beats repeat. Follows OUTCOMES order.
 */
export function outcomeRank(outcome: Outcome): number {
  return OUTCOMES.indexOf(outcome);
}

/** Human-facing words for each outcome: its label and its counted nouns. */
const OUTCOME_WORDS: Record<Outcome, { label: string; one: string; many: string }> = {
  attempt: { label: "Attempt", one: "attempt", many: "attempts" },
  repeat: { label: "Repeat", one: "repeat", many: "repeats" },
  send: { label: "Send", one: "send", many: "sends" },
  flash: { label: "Flash", one: "flash", many: "flashes" },
};

/** Human-facing label for an outcome. */
export function outcomeLabel(outcome: Outcome): string {
  return OUTCOME_WORDS[outcome].label;
}

/** "1 send", "3 flashes" — a count of one outcome. */
export function outcomeCount(outcome: Outcome, n: number): string {
  const words = OUTCOME_WORDS[outcome];
  return `${n} ${n === 1 ? words.one : words.many}`;
}

/** How many climbs a per-outcome tally holds in all. */
export function totalOutcomes(counts: Record<Outcome, number>): number {
  return OUTCOMES.reduce((n, o) => n + counts[o], 0);
}

/** A zeroed per-outcome tally, keyed in OUTCOMES order. */
export function zeroOutcomeCounts(): Record<Outcome, number> {
  return Object.fromEntries(OUTCOMES.map((o) => [o, 0])) as Record<Outcome, number>;
}
