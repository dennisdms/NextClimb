import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { migrate as runMigrations } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { connect, migrateFile } from "@/db/connect";
import journal from "../drizzle/meta/_journal.json";

describe("migrateFile", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  function tempDir() {
    const dir = mkdtempSync(join(tmpdir(), "climbs-"));
    dirs.push(dir);
    return dir;
  }

  const latestTag = journal.entries.at(-1)!.tag;

  /** A database file on the 0001 schema with one session, i.e. behind the latest migration. */
  function behindFile() {
    const dir = tempDir();
    const migrations = join(dir, "drizzle");
    cpSync("./drizzle", migrations, { recursive: true });
    const journalPath = join(migrations, "meta/_journal.json");
    const old = JSON.parse(readFileSync(journalPath, "utf8"));
    old.entries = old.entries.slice(0, 2);
    writeFileSync(journalPath, JSON.stringify(old));

    const path = join(dir, "climbs.db");
    const { db, sqlite } = connect(path);
    runMigrations(db, { migrationsFolder: migrations });
    sqlite.prepare("INSERT INTO sessions (id, started_at, ended_at) VALUES (1, 0, 1000)").run();
    sqlite.close();
    return path;
  }

  it("creates and migrates a missing database, without a backup", () => {
    const path = join(tempDir(), "climbs.db");
    expect(migrateFile(path)).toEqual({ migrated: true, backup: null });
    expect(migrateFile(path)).toEqual({ migrated: false, backup: null });
  });

  it("backs up a database that is behind, then migrates it", () => {
    const path = behindFile();
    const result = migrateFile(path);
    expect(result).toEqual({ migrated: true, backup: `${path}.pre-${latestTag}` });

    const backup = new Database(result.backup!, { readonly: true });
    try {
      // The backup is the pre-migration schema and data.
      expect(backup.prepare("SELECT name FROM sqlite_master WHERE name IN ('ascents', 'climbs')").all()).toEqual([
        { name: "ascents" },
      ]);
      expect(backup.prepare("SELECT id FROM sessions").all()).toEqual([{ id: 1 }]);
    } finally {
      backup.close();
    }
    const migrated = new Database(path, { readonly: true });
    try {
      expect(migrated.prepare("SELECT name FROM sqlite_master WHERE name IN ('ascents', 'climbs')").all()).toEqual([
        { name: "climbs" },
      ]);
    } finally {
      migrated.close();
    }
  });

  it("keeps an existing backup from an earlier attempt", () => {
    const path = behindFile();
    const backup = `${path}.pre-${latestTag}`;
    writeFileSync(backup, "earlier backup");
    migrateFile(path);
    expect(readFileSync(backup, "utf8")).toBe("earlier backup");
  });

  it("leaves an up-to-date database alone", () => {
    const path = join(tempDir(), "climbs.db");
    migrateFile(path);
    expect(migrateFile(path)).toEqual({ migrated: false, backup: null });
    expect(existsSync(`${path}.pre-${latestTag}`)).toBe(false);
  });
});
