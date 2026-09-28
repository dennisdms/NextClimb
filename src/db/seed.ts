import { parseArgs } from "node:util";
import { count } from "drizzle-orm";
import type { Ascent } from "@/domain/ascent";
import type { SessionWithAscents } from "@/domain/csv";
import type { Discipline } from "@/domain/discipline";
import { gradeOrder, gradesFor } from "@/domain/grades";
import { replaceAllSessions } from "@/repo/sessions";
import { assertMigrated, connect, DB_PATH } from "./connect";
import { sessions } from "./schema";

/**
 * Development seeder (`pnpm db:seed`). Fills the local database with a plausible
 * climbing history: ~14 months of evening sessions, 1-3 a week, each stored as
 * an ended Session starting a few minutes before its first ascent, whose grades
 * climb steadily over time and skew toward the climber's current limit (so the
 * pyramid, max-grade and volume charts all have something to show, including the
 * "all time" vs "last year" windows). Generation is seeded, so the same
 * `--seed` always produces the same data.
 *
 * Refuses to touch a non-empty database unless `--reset` is given, and requires
 * the schema to be migrated first, like the app does.
 *
 *   pnpm db:seed                  # seed an empty database
 *   pnpm db:seed --reset          # wipe all sessions and ascents, then seed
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

/**
 * A grade at or below the current limit, biased toward the easier warm-up end
 * so aggregates form a pyramid. Occasionally a project one grade above the limit.
 */
function pickGrade(discipline: Discipline, progress: number) {
  const scale = gradesFor(discipline);
  const { from, to } = PROGRESSION[discipline];
  const lo = gradeOrder(discipline, from);
  const hi = gradeOrder(discipline, to);
  const limit = Math.round(lo + (hi - lo) * progress);
  // sqrt of a uniform draw gives P(offset = k) proportional to 2k + 1 for k in
  // 0..3: few sends at the limit, most a few grades below it.
  const offset = Math.floor(Math.sqrt(random()) * 4);
  const ordinal = chance(0.04) ? limit + 1 : limit - offset;
  return scale[Math.min(Math.max(ordinal, 0), scale.length - 1)];
}

function generate(): SessionWithAscents[] {
  const end = new Date();
  const start = new Date(end);
  start.setMonth(start.getMonth() - months);
  const span = end.getTime() - start.getTime();

  const result: SessionWithAscents[] = [];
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
    const sessionAscents: Ascent[] = [];
    for (let i = 0; i < climbs; i++) {
      time.setMinutes(time.getMinutes() + between(gap[0], gap[1]));
      if (time > end) break;
      sessionAscents.push({ timestamp: new Date(time), discipline, grade: pickGrade(discipline, progress) });
    }
    if (sessionAscents.length === 0) continue;
    result.push({ startedAt, endedAt: sessionAscents[sessionAscents.length - 1].timestamp, ascents: sessionAscents });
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
  const total = generated.reduce((n, s) => n + s.ascents.length, 0);
  console.log(`Seeded ${generated.length} sessions (${total} ascents) over ${months} months into ${DB_PATH}`);
} finally {
  sqlite.close();
}
