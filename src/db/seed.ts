import { parseArgs } from "node:util";
import { count } from "drizzle-orm";
import type { Climb } from "@/domain/climb";
import type { SessionWithClimbs } from "@/domain/csv";
import type { Discipline } from "@/domain/discipline";
import { gradeOrder, gradesFor } from "@/domain/grades";
import type { Outcome } from "@/domain/outcome";
import { replaceAllSessions } from "@/repo/sessions";
import { assertMigrated, connect, DB_PATH } from "./connect";
import { sessions } from "./schema";

/**
 * Development seeder (`pnpm db:seed`). Fills the local database with a plausible
 * climbing history: ~14 months of evening sessions, 1-3 a week, each stored as
 * an ended Session starting a few minutes before its first climb, whose grades
 * climb steadily over time and skew toward the climber's current limit (so the
 * pyramid, max-grade and volume charts all have something to show, including the
 * "all time" vs "last year" windows). Each climb's outcome follows its distance
 * from that limit — warm-ups flashed or repeated, limit grades often only
 * attempted — and some sessions work a project over several attempts, so every
 * outcome shows up where it would in real climbing. Generation is seeded, so
 * the same `--seed` always produces the same data.
 *
 * Refuses to touch a non-empty database unless `--reset` is given, and requires
 * the schema to be migrated first, like the app does.
 *
 *   pnpm db:seed                  # seed an empty database
 *   pnpm db:seed --reset          # wipe all sessions and climbs, then seed
 *   pnpm db:seed --months 3 --seed 7
 */

const { values: args } = parseArgs({
  options: {
    reset: { type: "boolean", default: false },
    months: { type: "string", default: "14" },
    seed: { type: "string", default: "42" },
  },
});

const months = Number(args.months);
const seed = Number(args.seed);
if (!Number.isInteger(months) || months < 1) throw new Error("--months must be a positive integer");
if (!Number.isInteger(seed)) throw new Error("--seed must be an integer");

if (process.env.NODE_ENV === "production") {
  throw new Error("Refusing to seed with NODE_ENV=production.");
}

/** mulberry32: tiny deterministic PRNG so runs are reproducible. */
function prng(state: number) {
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = prng(seed);
const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const chance = (p: number) => random() < p;

/**
 * Per-discipline progression: the hardest grade the climber can send at the
 * start and end of the seeded period. Linearly interpolated in between.
 */
const PROGRESSION: Record<Discipline, { from: string; to: string }> = {
  bouldering: { from: "V3", to: "V7" },
  sport: { from: "5.10a", to: "5.11c" },
  "top-rope": { from: "5.10b", to: "5.12a" },
};

/** Which discipline a session focuses on, weighted. */
function pickDiscipline(): Discipline {
  const r = random();
  if (r < 0.6) return "bouldering";
  if (r < 0.85) return "sport";
  return "top-rope";
}

/** The ordinal of the hardest grade the climber can top at `progress` (0..1). */
function limitAt(discipline: Discipline, progress: number): number {
  const { from, to } = PROGRESSION[discipline];
  const lo = gradeOrder(discipline, from);
  const hi = gradeOrder(discipline, to);
  return Math.round(lo + (hi - lo) * progress);
}

/** Clamp an ordinal onto the discipline's scale and return that grade. */
function gradeAt(discipline: Discipline, ordinal: number) {
  const scale = gradesFor(discipline);
  return scale[Math.min(Math.max(ordinal, 0), scale.length - 1)];
}

/**
 * A grade at or below the current limit, biased toward the easier warm-up end
 * so aggregates form a pyramid. Sometimes a project one grade above the limit.
 */
function pickGrade(discipline: Discipline, progress: number) {
  const limit = limitAt(discipline, progress);
  // sqrt of a uniform draw gives P(offset = k) proportional to 2k + 1 for k in
  // 0..3: few climbs at the limit, most a few grades below it.
  const offset = Math.floor(Math.sqrt(random()) * 4);
  return gradeAt(discipline, chance(0.08) ? limit + 1 : limit - offset);
}

/**
 * Outcome odds by a climb's distance from the limit: warm-ups are flashed or
 * repeated, grades near the limit are sent after a fight or not at all, and a
 * project above it is mostly attempts. Nothing at or above the limit is a
 * repeat. Weights are percentages, summing to 100. `generate` then makes the
 * history consistent (see `settle`).
 */
const ODDS: { maxOffset: number; odds: Record<Outcome, number> }[] = [
  { maxOffset: -3, odds: { flash: 45, send: 8, repeat: 45, attempt: 2 } },
  { maxOffset: -2, odds: { flash: 25, send: 30, repeat: 35, attempt: 10 } },
  { maxOffset: -1, odds: { flash: 10, send: 45, repeat: 25, attempt: 20 } },
  { maxOffset: 0, odds: { flash: 3, send: 47, repeat: 0, attempt: 50 } },
  { maxOffset: Infinity, odds: { flash: 0, send: 15, repeat: 0, attempt: 85 } },
];

/** Draw a key from percentage weights. */
function weighted<K extends string>(odds: Record<K, number>): K {
  let r = random() * 100;
  const entries = Object.entries(odds) as [K, number][];
  for (const [key, weight] of entries) {
    r -= weight;
    if (r < 0) return key;
  }
  return entries[entries.length - 1][0];
}

/** How a climb went, from the odds for its distance from the current limit. */
function pickOutcome(discipline: Discipline, grade: string, progress: number): Outcome {
  const offset = gradeOrder(discipline, grade) - limitAt(discipline, progress);
  return weighted(ODDS.find((o) => offset <= o.maxOffset)!.odds);
}

type PlannedClimb = Pick<Climb, "grade" | "outcome">;

/**
 * A session's climbs before they get times. About one session in six works a
 * project — one grade at or just above the limit — with two to four attempts
 * spread through the session, the last of which is sometimes the send.
 */
function planSession(discipline: Discipline, progress: number, count: number): PlannedClimb[] {
  const planned: PlannedClimb[] = Array.from({ length: count }, () => {
    const grade = pickGrade(discipline, progress);
    return { grade, outcome: pickOutcome(discipline, grade, progress) };
  });
  if (!chance(1 / 6)) return planned;

  const project = gradeAt(discipline, limitAt(discipline, progress) + between(0, 1));
  const tries = between(2, 4);
  // Each try lands after the previous one, so a closing send really is last.
  let at = -1;
  for (let i = 0; i < tries; i++) {
    const last = i === tries - 1;
    at = between(at + 1, planned.length);
    planned.splice(at, 0, { grade: project, outcome: last && chance(0.3) ? "send" : "attempt" });
  }
  return planned;
}

/**
 * What the climber has done at each grade so far, per discipline — used to
 * keep outcomes honest as the history unfolds (CONTEXT.md, Outcome).
 */
const tried = new Map<Discipline, Set<string>>();
const sent = new Map<Discipline, Set<string>>();
const seen = (map: Map<Discipline, Set<string>>, d: Discipline) => {
  if (!map.has(d)) map.set(d, new Set());
  return map.get(d)!;
};

/**
 * Make a planned session consistent with everything before it. A grade never
 * topped can't be repeated: below the limit it is a warm-up the climber
 * flashes, at the limit a send. A send of a grade never tried is a send only
 * after a try, so near the limit an attempt goes just before it, while a
 * warm-up is simply flashed instead (keeping sessions near their planned
 * length).
 */
function settle(discipline: Discipline, progress: number, planned: PlannedClimb[]): PlannedClimb[] {
  const tries = seen(tried, discipline);
  const tops = seen(sent, discipline);
  const limit = limitAt(discipline, progress);
  const settled: PlannedClimb[] = [];
  for (const climb of planned) {
    let { outcome } = climb;
    const warmUp = gradeOrder(discipline, climb.grade) <= limit - 2;
    if (outcome === "repeat" && !tops.has(climb.grade)) outcome = "send";
    if (outcome === "send" && !tries.has(climb.grade)) {
      if (warmUp) outcome = "flash";
      else settled.push({ grade: climb.grade, outcome: "attempt" });
    }
    settled.push({ grade: climb.grade, outcome });
    tries.add(climb.grade);
    if (outcome !== "attempt") tops.add(climb.grade);
  }
  return settled;
}

function generate(): SessionWithClimbs[] {
  const end = new Date();
  const start = new Date(end);
  start.setMonth(start.getMonth() - months);
  const span = end.getTime() - start.getTime();

  const result: SessionWithClimbs[] = [];
  for (const day = new Date(start); day < end; day.setDate(day.getDate() + 1)) {
    // ~2 sessions a week on average; an occasional week off comes for free.
    if (!chance(2 / 7)) continue;

    const progress = (day.getTime() - start.getTime()) / span;
    const discipline = pickDiscipline();
    const climbs = discipline === "bouldering" ? between(5, 12) : between(3, 7);
    const gap = discipline === "bouldering" ? [4, 12] : [12, 25];

    const time = new Date(day);
    time.setHours(between(17, 19), between(0, 59), 0, 0);
    const startedAt = new Date(time);
    const sessionClimbs: Climb[] = [];
    for (const { grade, outcome } of settle(discipline, progress, planSession(discipline, progress, climbs))) {
      time.setMinutes(time.getMinutes() + between(gap[0], gap[1]));
      if (time > end) break;
      sessionClimbs.push({ timestamp: new Date(time), discipline, grade, outcome });
    }
    if (sessionClimbs.length === 0) continue;
    result.push({ startedAt, endedAt: sessionClimbs[sessionClimbs.length - 1].timestamp, climbs: sessionClimbs });
  }
  return result;
}

const { db, sqlite } = connect(DB_PATH);
try {
  assertMigrated(sqlite, DB_PATH);

  const existing = db.select({ n: count() }).from(sessions).get()?.n ?? 0;
  if (existing > 0 && !args.reset) {
    throw new Error(`${DB_PATH} already has ${existing} sessions - pass --reset to replace them.`);
  }

  const generated = generate();
  replaceAllSessions(db, generated);
  const total = generated.reduce((n, s) => n + s.climbs.length, 0);
  console.log(`Seeded ${generated.length} sessions (${total} climbs) over ${months} months into ${DB_PATH}`);
} finally {
  sqlite.close();
}
