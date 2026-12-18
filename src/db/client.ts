import { connect, DB_PATH } from "./connect";

/**
 * The application's single SQLite connection (ADR-0002: one file, one replica).
 * The schema is current by the time this opens: the server migrates at startup
 * (src/instrumentation.ts). Cached on `globalThis` so Next.js hot-reloads reuse one
 * connection instead of opening a new file handle each time.
 */
const globalForDb = globalThis as unknown as {
  __climbsDb?: ReturnType<typeof connect>["db"];
};

export const db = globalForDb.__climbsDb ?? (globalForDb.__climbsDb = connect(DB_PATH).db);
