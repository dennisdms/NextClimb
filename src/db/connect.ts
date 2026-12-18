import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate as runMigrations } from "drizzle-orm/better-sqlite3/migrator";
import journal from "../../drizzle/meta/_journal.json";
import * as schema from "./schema";

/**
 * Open a SQLite database at `path` and return the Drizzle handle. Does not migrate:
 * the server migrates once at startup (src/instrumentation.ts, via `migrateFile`).
 */
export function connect(path: string) {
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  // Climbs cascade-delete with their session (ADR-0005); make sure SQLite enforces it.
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  return { db, sqlite };
}

export function migrate(db: ReturnType<typeof connect>["db"]) {
  runMigrations(db, { migrationsFolder: "./drizzle" });
}

/**
 * Bring the database file at `path` up to date, creating it if missing. Before
 * migrating a database that already has a schema, copies it to
 * `<path>.pre-<latest migration>` as a rollback point (kept if one already exists,
 * so a retry after a failed migration doesn't overwrite the good copy). Returns the
 * backup path, or null when nothing was backed up.
 */
export function migrateFile(path: string): { migrated: boolean; backup: string | null } {
  const { db, sqlite } = connect(path);
  try {
    const latest = journal.entries.at(-1);
    const applied = lastApplied(sqlite);
    if (!latest || applied >= latest.when) return { migrated: false, backup: null };
    let backup: string | null = null;
    if (applied > 0) {
      backup = `${path}.pre-${latest.tag}`;
      if (!existsSync(backup)) sqlite.prepare("VACUUM INTO ?").run(backup);
    }
    migrate(db);
    return { migrated: true, backup };
  } finally {
    sqlite.close();
  }
}

/** When the newest applied migration was created (0 if none), as drizzle's migrator compares them. */
function lastApplied(sqlite: Database.Database) {
  const hasTable = sqlite
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'")
    .get();
  if (!hasTable) return 0;
  return (sqlite.prepare("SELECT max(created_at) AS t FROM __drizzle_migrations").get() as { t: number | null }).t ?? 0;
}

export const DB_PATH = process.env.DATABASE_URL ?? "./data/climbs.db";
