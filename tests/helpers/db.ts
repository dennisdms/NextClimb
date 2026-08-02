import { connect } from "@/db/connect";

/** Open a Drizzle handle over a fresh SQLite database with migrations applied. */
export function openDb(path = ":memory:") {
  const { db, sqlite } = connect(path);
  return { db, close: () => sqlite.close() };
}
