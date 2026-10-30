import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate as runMigrations } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { connect, migrate } from "@/db/connect";

/**
 * The 0002 migration must carry every existing ascent over into `climbs`
 * untouched, as a `send`: this applies migrations up to 0001 from a copy of the
 * migrations folder, writes rows in that shape, then migrates to the latest.
 */
describe("climb outcomes migration", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("renames ascents to climbs in place and marks every row a send", () => {
    const dir = mkdtempSync(join(tmpdir(), "climbs-migrations-"));
    dirs.push(dir);
    cpSync("./drizzle", dir, { recursive: true });
    const journalPath = join(dir, "meta/_journal.json");
    const journal = JSON.parse(readFileSync(journalPath, "utf8"));
    journal.entries = journal.entries.slice(0, 2);
    writeFileSync(journalPath, JSON.stringify(journal));

    const { db, sqlite } = connect(":memory:");
    try {
      runMigrations(db, { migrationsFolder: dir });
      const base = Date.UTC(2026, 7, 1, 18);
      sqlite.prepare("INSERT INTO sessions (id, started_at, ended_at) VALUES (?, ?, ?)").run(1, base, base + 1000);
      sqlite.prepare("INSERT INTO sessions (id, started_at, ended_at) VALUES (?, ?, ?)").run(2, base + 5000, null);
      const insert = sqlite.prepare(
        "INSERT INTO ascents (id, session_id, timestamp, discipline, grade) VALUES (?, ?, ?, ?, ?)",
      );
      insert.run(7, 1, base, "bouldering", "V3");
      insert.run(9, 1, base + 1000, "sport", "5.10a");
      insert.run(12, 2, base + 5000, "top-rope", "5.9");

      migrate(db);

      const climbs = sqlite.prepare("SELECT * FROM climbs ORDER BY id").all();
      expect(climbs).toEqual([
        { id: 7, session_id: 1, timestamp: base, discipline: "bouldering", grade: "V3", outcome: "send" },
        { id: 9, session_id: 1, timestamp: base + 1000, discipline: "sport", grade: "5.10a", outcome: "send" },
        { id: 12, session_id: 2, timestamp: base + 5000, discipline: "top-rope", grade: "5.9", outcome: "send" },
      ]);
      const tables = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('ascents', 'climbs')")
        .all();
      expect(tables).toEqual([{ name: "climbs" }]);
      const indexes = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'climbs' ORDER BY name")
        .all();
      expect(indexes).toEqual([{ name: "climbs_session_id_idx" }, { name: "climbs_timestamp_idx" }]);
      // Deleting a session still cascades to its climbs.
      sqlite.prepare("DELETE FROM sessions WHERE id = 1").run();
      expect(sqlite.prepare("SELECT id FROM climbs").all()).toEqual([{ id: 12 }]);
    } finally {
      sqlite.close();
    }
  });
});
