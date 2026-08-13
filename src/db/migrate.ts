import { connect, migrate, DB_PATH } from "./connect";

/**
 * Standalone migration runner (`npm run db:migrate`) - the explicit deploy step
 * that applies migrations, e.g. a Kubernetes init container before the single app
 * replica starts (ADR-0002). The app itself does not migrate on open.
 */
const { db, sqlite } = connect(DB_PATH);
migrate(db);
sqlite.close();
console.log(`Migrations applied to ${DB_PATH}`);
