import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate as runMigrations } from "drizzle-orm/better-sqlite3/migrator";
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
  const db = drizzle(sqlite, { schema });
  return { db, sqlite };
}

export function migrate(db: ReturnType<typeof connect>["db"]) {
  runMigrations(db, { migrationsFolder: "./drizzle" });
}

export const DB_PATH = process.env.DATABASE_URL ?? "./data/climbs.db";
