import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { assertMigrated, connect, migrate } from "@/db/connect";

describe("assertMigrated", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  function openFile() {
    const dir = mkdtempSync(join(tmpdir(), "climbs-"));
    dirs.push(dir);
    const path = join(dir, "climbs.db");
    return { path, ...connect(path) };
  }

  it("rejects a database that was never migrated", () => {
    const { path, sqlite } = openFile();
    try {
      expect(() => assertMigrated(sqlite, path)).toThrow(/pnpm db:migrate/);
    } finally {
      sqlite.close();
    }
  });

  it("rejects a database missing the latest migration", () => {
    const { path, db, sqlite } = openFile();
    try {
      migrate(db);
      sqlite.exec("DELETE FROM __drizzle_migrations");
      expect(() => assertMigrated(sqlite, path)).toThrow(/not migrated/);
    } finally {
      sqlite.close();
    }
  });

  it("accepts a fully migrated database", () => {
    const { path, db, sqlite } = openFile();
    try {
      migrate(db);
      expect(() => assertMigrated(sqlite, path)).not.toThrow();
    } finally {
      sqlite.close();
    }
  });
});
