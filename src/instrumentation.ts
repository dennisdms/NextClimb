/**
 * Runs once when the Next.js server starts, before it serves a request: applies
 * pending migrations to the SQLite file. Safe because exactly one server opens the
 * file (ADR-0002).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { DB_PATH, migrateFile } = await import("./db/connect");
  if (DB_PATH === ":memory:") return;
  try {
    const { migrated, backup } = migrateFile(DB_PATH);
    if (migrated) console.log(`Migrated ${DB_PATH}${backup ? ` (backup: ${backup})` : ""}`);
  } catch (error) {
    // Next logs a failed register() but keeps serving; exit so the pod restarts
    // instead of serving a database it couldn't migrate.
    console.error(`Migrating ${DB_PATH} failed:`, error);
    process.exit(1);
  }
}
