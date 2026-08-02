import type { Discipline } from "./discipline";

/**
 * A Grade is a difficulty rating that has been checked against a discipline's
 * scale. Structurally it is still the label string ("V5", "5.10a"), but the
 * brand records that it came from a catalog — so an arbitrary string cannot be
 * passed where a validated Grade is required. Grades are never free text
 * (CONTEXT.md); the only ways to obtain one are `gradesFor` (which yields the
 * catalog) and the `isValidGrade` type guard.
 */
export type Grade = string & { readonly __brand: "Grade" };

/**
 * Grade catalogs — the single source of truth for which grades exist and in what
 * order. Ordering is first-class so later views (max grade over time, grade
 * pyramid) can sort and aggregate without re-deriving it.
 *
 * Each catalog is stored easiest-first, so an index into the array *is* the
 * grade's ordinal. The values are branded `Grade` by construction: the catalog
 * is what *defines* validity, so the assertion here is the one honest place to
 * mint a Grade.
 */

// V-scale: V0..V17 (bouldering).
const V_SCALE: readonly Grade[] = Array.from(
  { length: 18 },
  (_, i) => `V${i}` as Grade,
);

// YDS: 5.6..5.9 have no letter; 5.10..5.15 subdivide into a/b/c/d.
const YDS: readonly Grade[] = [
  "5.6",
  "5.7",
  "5.8",
  "5.9",
  ...[10, 11, 12, 13, 14, 15].flatMap((n) =>
    ["a", "b", "c", "d"].map((letter) => `5.${n}${letter}`),
  ),
].map((grade) => grade as Grade);

const CATALOG: Record<Discipline, readonly Grade[]> = {
  bouldering: V_SCALE,
  sport: YDS,
  "top-rope": YDS,
};

/** The ordered scale for a discipline, easiest grade first. */
export function gradesFor(discipline: Discipline): readonly Grade[] {
  return CATALOG[discipline];
}

/** Whether `grade` belongs to `discipline`'s scale; narrows it to `Grade`. */
export function isValidGrade(
  discipline: Discipline,
  grade: string,
): grade is Grade {
  return (CATALOG[discipline] as readonly string[]).includes(grade);
}

/**
 * The grade's ordinal within its discipline (0 = easiest). Throws on a grade
 * that is not in the scale, rather than inventing an order for garbage input.
 */
export function gradeOrder(discipline: Discipline, grade: string): number {
  const order = (CATALOG[discipline] as readonly string[]).indexOf(grade);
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
