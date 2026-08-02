import { connect, DB_PATH } from "./connect";

/**
 * Standalone migration runner (`npm run db:migrate`). The app also migrates on
 * open, but a dedicated step lets migrations run as an explicit part of a deploy
 * — e.g. a Kubernetes init container before the single app replica starts
 * (ADR-0002).
 */
const { sqlite } = connect(DB_PATH);
sqlite.close();
console.log(`Migrations applied to ${DB_PATH}`);
