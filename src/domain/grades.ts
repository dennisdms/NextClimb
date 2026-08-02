import type { Discipline } from "./discipline";

/**
 * Grade catalogs — the single source of truth for which grades exist and in what
 * order. A Grade is never free text (CONTEXT.md); it is always one of these
 * enumerated, ordered values. Ordering is first-class so later views (max grade
 * over time, grade pyramid) can sort and aggregate without re-deriving it.
 *
 * Each catalog is stored easiest-first, so an index into the array *is* the
 * grade's ordinal.
 */

// V-scale: V0..V17 (bouldering).
const V_SCALE: readonly string[] = Array.from(
  { length: 18 },
  (_, i) => `V${i}`,
);

// YDS: 5.6..5.9 have no letter; 5.10..5.15 subdivide into a/b/c/d.
const YDS: readonly string[] = [
  "5.6",
  "5.7",
  "5.8",
  "5.9",
  ...[10, 11, 12, 13, 14, 15].flatMap((n) =>
    ["a", "b", "c", "d"].map((letter) => `5.${n}${letter}`),
  ),
];

const CATALOG: Record<Discipline, readonly string[]> = {
  bouldering: V_SCALE,
  sport: YDS,
  "top-rope": YDS,
};

/** The ordered scale for a discipline, easiest grade first. */
export function gradesFor(discipline: Discipline): readonly string[] {
  return CATALOG[discipline];
}

/** Whether `grade` belongs to `discipline`'s scale. */
export function isValidGrade(discipline: Discipline, grade: string): boolean {
  return CATALOG[discipline].includes(grade);
}

/**
 * The grade's ordinal within its discipline (0 = easiest). Throws on a grade
 * that is not in the scale, rather than inventing an order for garbage input.
 */
export function gradeOrder(discipline: Discipline, grade: string): number {
  const order = CATALOG[discipline].indexOf(grade);
  if (order === -1) {
    throw new Error(`Unknown ${discipline} grade: ${JSON.stringify(grade)}`);
  }
  return order;
}

/** Comparator for two grades in the same discipline (ascending difficulty). */
export function compareGrades(
  discipline: Discipline,
  a: string,
  b: string,
): number {
  return gradeOrder(discipline, a) - gradeOrder(discipline, b);
}
