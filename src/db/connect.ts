import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

/**
 * Open a SQLite database at `path`, apply pending migrations, and return the
 * Drizzle handle. The single place the app, the standalone migrate step, and the
 * tests all obtain a connection from, so setup never drifts between them.
 */
export function connect(path: string) {
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: "./drizzle" });
  return { db, sqlite };
}

export const DB_PATH = process.env.DATABASE_URL ?? "./data/climbs.db";
