/**
 * The style of an Ascent — one of exactly three values (see CONTEXT.md).
 * Deliberately not called "type"/"category"/"style".
 */
export const DISCIPLINES = ["bouldering", "sport", "top-rope"] as const;

export type Discipline = (typeof DISCIPLINES)[number];

export function isDiscipline(value: unknown): value is Discipline {
  return (
    typeof value === "string" &&
    (DISCIPLINES as readonly string[]).includes(value)
  );
}

const DISCIPLINE_LABELS: Record<Discipline, string> = {
  bouldering: "Bouldering",
  sport: "Sport",
  "top-rope": "Top-rope",
};

/** Human-facing label for a discipline (uses the canonical wording). */
export function disciplineLabel(discipline: Discipline): string {
  return DISCIPLINE_LABELS[discipline];
}
