import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Grade } from "@/domain/grades";
import { createClimb, listClimbs } from "@/repo/climbs";
import { startSession } from "@/repo/sessions";
import { openDb } from "./helpers/db";

describe("climbs repository", () => {
  it("persists a climb into a session and returns it with a row id", () => {
    const { db, close } = openDb();
    try {
      const session = startSession(db, new Date("2026-08-01T18:00:00Z"));
      const stored = createClimb(db, session.id, {
        timestamp: new Date("2026-08-01T18:30:00Z"),
        discipline: "bouldering",
        grade: "V4" as Grade,
      outcome: "send",
      });
      expect(stored.id).toBeTypeOf("number");
      expect(stored.sessionId).toBe(session.id);
      expect(stored.discipline).toBe("bouldering");
      expect(stored.grade).toBe("V4");
      expect(stored.timestamp.toISOString()).toBe("2026-08-01T18:30:00.000Z");
    } finally {
      close();
    }
  });

  it("lists climbs newest-first regardless of insertion order", () => {
    const { db, close } = openDb();
    try {
      const { id } = startSession(db, new Date("2026-07-01T09:00:00Z"));
      createClimb(db, id, { timestamp: new Date("2026-07-01T10:00:00Z"), discipline: "sport", grade: "5.10a" as Grade, outcome: "send" });
      createClimb(db, id, { timestamp: new Date("2026-08-01T10:00:00Z"), discipline: "bouldering", grade: "V2" as Grade, outcome: "send" });
      createClimb(db, id, { timestamp: new Date("2026-07-15T10:00:00Z"), discipline: "top-rope", grade: "5.8" as Grade, outcome: "send" });

      const list = listClimbs(db);
      expect(list.map((a) => a.grade)).toEqual(["V2", "5.8", "5.10a"]);
    } finally {
      close();
    }
  });

  it("rejects a climb for a session that doesn't exist", () => {
    const { db, close } = openDb();
    try {
      expect(() =>
        createClimb(db, 999, { timestamp: new Date(), discipline: "sport", grade: "5.10a" as Grade, outcome: "send" }),
      ).toThrow(/FOREIGN KEY/);
    } finally {
      close();
    }
  });

  const tempDbs: string[] = [];
  afterEach(() => {
    for (const dir of tempDbs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("survives a process restart (data written to a file is read back)", () => {
    const dir = mkdtempSync(join(tmpdir(), "climbs-"));
    tempDbs.push(dir);
    const file = join(dir, "climbs.db");

    const first = openDb(file);
    const { id } = startSession(first.db, new Date("2026-08-02T11:00:00Z"));
    createClimb(first.db, id, {
      timestamp: new Date("2026-08-02T12:00:00Z"),
      discipline: "sport",
      grade: "5.11b" as Grade,
      outcome: "send",
    });
    first.close();

    // Reopen as a fresh connection — simulates an app restart.
    const second = openDb(file);
    try {
      const list = listClimbs(second.db);
      expect(list).toHaveLength(1);
      expect(list[0].grade).toBe("5.11b");
      expect(list[0].sessionId).toBe(id);
    } finally {
      second.close();
    }
  });
});
