import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate as runMigrations } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { connect, migrate } from "@/db/connect";

/**
 * The 0001 migration must carry existing (pre-sessions) ascents over into
 * sessions: this applies only 0000 from a copy of the migrations folder, writes
 * ascents in the old shape, then migrates to the latest schema.
 */
describe("sessions migration backfill", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("groups existing ascents into ended sessions by a 4h gap", () => {
    const dir = mkdtempSync(join(tmpdir(), "climbs-migrations-"));
    dirs.push(dir);
    cpSync("./drizzle", dir, { recursive: true });
    const journalPath = join(dir, "meta/_journal.json");
    const journal = JSON.parse(readFileSync(journalPath, "utf8"));
    journal.entries = journal.entries.slice(0, 1);
    writeFileSync(journalPath, JSON.stringify(journal));

    const { db, sqlite } = connect(":memory:");
    try {
      runMigrations(db, { migrationsFolder: dir });
      const insert = sqlite.prepare("INSERT INTO ascents (timestamp, discipline, grade) VALUES (?, ?, ?)");
      const h = 60 * 60 * 1000;
      const base = Date.UTC(2026, 7, 1, 18);
      insert.run(base + 2 * h, "sport", "5.10a"); // inserted out of order
      insert.run(base, "bouldering", "V3");
      insert.run(base + 6 * h, "bouldering", "V4"); // exactly 4h after the previous: same session
      insert.run(base + 30 * h, "top-rope", "5.9"); // next day: new session

      migrate(db);

      const sessions = sqlite.prepare("SELECT id, started_at, ended_at FROM sessions ORDER BY id").all();
      expect(sessions).toEqual([
        { id: 1, started_at: base, ended_at: base + 6 * h },
        { id: 2, started_at: base + 30 * h, ended_at: base + 30 * h },
      ]);
      const ascents = sqlite.prepare("SELECT id, session_id, grade FROM ascents ORDER BY id").all();
      expect(ascents).toEqual([
        { id: 1, session_id: 1, grade: "5.10a" },
        { id: 2, session_id: 1, grade: "V3" },
        { id: 3, session_id: 1, grade: "V4" },
        { id: 4, session_id: 2, grade: "5.9" },
      ]);
      // Deleting a session cascades to its ascents.
      sqlite.prepare("DELETE FROM sessions WHERE id = 1").run();
      expect(sqlite.prepare("SELECT count(*) AS n FROM ascents").get()).toEqual({ n: 1 });
    } finally {
      sqlite.close();
    }
  });
});
