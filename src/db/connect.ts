import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate as runMigrations } from "drizzle-orm/better-sqlite3/migrator";
import journal from "../../drizzle/meta/_journal.json";
import * as schema from "./schema";

/**
 * Open a SQLite database at `path` and return the Drizzle handle. Does not migrate -
 * call `migrate()` explicitly where that's needed (migrate.ts, tests). App runtime
 * code assumes migrations already ran via that dedicated step, e.g. a Kubernetes
 * init container (ADR-0002).
 */
export function connect(path: string) {
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  // Ascents cascade-delete with their session (ADR-0005); make sure SQLite enforces it.
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  return { db, sqlite };
}

export function migrate(db: ReturnType<typeof connect>["db"]) {
  runMigrations(db, { migrationsFolder: "./drizzle" });
}

/**
 * Throw unless the database at `sqlite` has every migration in the bundled journal
 * applied. The app never migrates itself, so this turns a missing or stale schema
 * into one clear startup error instead of "no such table" on the first query.
 * Compares timestamps the same way drizzle's migrator decides what is pending.
 */
export function assertMigrated(sqlite: Database.Database, path: string) {
  const latest = journal.entries.at(-1)?.when ?? 0;
  const hasTable = sqlite
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'")
    .get();
  const applied = hasTable
    ? ((sqlite.prepare("SELECT max(created_at) AS t FROM __drizzle_migrations").get() as { t: number | null }).t ?? 0)
    : 0;
  if (applied < latest) {
    throw new Error(notMigratedMessage(path));
  }
}

export function notMigratedMessage(path: string) {
  return `Database at ${path} is not migrated (or is behind) - run \`pnpm db:migrate\`.`;
}

export const DB_PATH = process.env.DATABASE_URL ?? "./data/climbs.db";
