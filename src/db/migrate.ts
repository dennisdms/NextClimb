import { DB_PATH, migrateFile } from "./connect";

/**
 * `pnpm db:migrate`: migrate without starting the server, e.g. before `pnpm db:seed`.
 * The server does the same at startup (src/instrumentation.ts).
 */
const { migrated, backup } = migrateFile(DB_PATH);
console.log(
  migrated ? `Migrated ${DB_PATH}${backup ? ` (backup: ${backup})` : ""}` : `${DB_PATH} is already up to date`,
);
