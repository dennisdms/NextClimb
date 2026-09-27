import { existsSync } from "node:fs";
import { assertMigrated, connect, DB_PATH, notMigratedMessage } from "./connect";

/**
 * The application's single SQLite connection (ADR-0002: one file, one replica).
 * Migrations run via the standalone migrate step, never here - but the connection
 * refuses to open a missing or unmigrated file so that mistake fails loudly.
 * `:memory:` (used by `next build`) skips the check: it is always empty and never
 * serves real data. Cached on `globalThis` so Next.js hot-reloads reuse one
 * connection instead of opening a new file handle each time.
 */
const globalForDb = globalThis as unknown as {
  __climbsDb?: ReturnType<typeof connect>["db"];
};

function open() {
  if (DB_PATH === ":memory:") return connect(DB_PATH).db;
  // connect() would create an empty file; don't let the app do that.
  if (!existsSync(DB_PATH)) throw new Error(notMigratedMessage(DB_PATH));
  const { db, sqlite } = connect(DB_PATH);
  try {
    assertMigrated(sqlite, DB_PATH);
  } catch (error) {
    sqlite.close();
    throw error;
  }
  return db;
}

export const db = globalForDb.__climbsDb ?? (globalForDb.__climbsDb = open());
