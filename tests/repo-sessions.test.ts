import { describe, expect, it } from "vitest";
import type { Ascent } from "@/domain/ascent";
import type { Grade } from "@/domain/grades";
import { createAscent, deleteAscent, listAscents, restoreAscent } from "@/repo/ascents";
import {
  deleteSession,
  endSession,
  getActiveSession,
  getSession,
  listSessions,
  replaceAllSessions,
  startSession,
} from "@/repo/sessions";
import { openDb } from "./helpers/db";

const t = (hhmm: string) => new Date(`2026-08-01T${hhmm}:00Z`);
const boulder = (hhmm: string, grade = "V3"): Ascent => ({
  timestamp: t(hhmm),
  discipline: "bouldering",
  grade: grade as Grade,
});

function withDb(fn: (db: ReturnType<typeof openDb>["db"]) => void) {
  const { db, close } = openDb();
  try {
    fn(db);
  } finally {
    close();
  }
}

describe("sessions repository", () => {
  it("allows only one active session; starting again returns it", () => {
    withDb((db) => {
      const first = startSession(db, t("18:00"));
      const again = startSession(db, t("18:05"));
      expect(again).toEqual(first);
      expect(getActiveSession(db)).toEqual(first);
      expect(listSessions(db)).toHaveLength(1);
    });
  });

  it("ends a session at the time of its last climb", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      createAscent(db, id, boulder("18:20"));
      createAscent(db, id, boulder("19:40"));
      expect(endSession(db, id)).toBe("ended");
      expect(getActiveSession(db)).toBeNull();
      const session = getSession(db, id);
      expect(session?.startedAt).toEqual(t("18:00"));
      expect(session?.endedAt).toEqual(t("19:40"));
    });
  });

  it("moves the start earlier for a climb backdated before it", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      createAscent(db, id, boulder("17:15"));
      expect(getSession(db, id)?.startedAt).toEqual(t("17:15"));
    });
  });

  it("discards a session ended without climbs", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      expect(endSession(db, id)).toBe("discarded");
      expect(listSessions(db)).toEqual([]);
    });
  });

  it("re-fits an ended session's end when its last climb is deleted, and undo restores it", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      createAscent(db, id, boulder("18:20"));
      const last = createAscent(db, id, boulder("19:40"));
      endSession(db, id);

      const snapshot = deleteAscent(db, last.id);
      expect(snapshot?.endedAt).toEqual(t("19:40"));
      expect(getSession(db, id)?.endedAt).toEqual(t("18:20"));

      restoreAscent(db, last, snapshot!);
      restoreAscent(db, last, snapshot!); // idempotent
      const session = getSession(db, id);
      expect(session?.endedAt).toEqual(t("19:40"));
      expect(session?.ascents.map((a) => a.id)).toEqual([last.id, expect.any(Number)]);
    });
  });

  it("keeps an ended session that loses all of its climbs", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      const only = createAscent(db, id, boulder("18:20"));
      endSession(db, id);
      deleteAscent(db, only.id);
      expect(getSession(db, id)).toMatchObject({ ascents: [], endedAt: t("18:20") });
    });
  });

  it("recreates a removed session when restoring one of its climbs", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      const only = createAscent(db, id, boulder("18:20"));
      const snapshot = deleteAscent(db, only.id)!;
      endSession(db, id); // now empty → discarded
      expect(getSession(db, id)).toBeNull();

      restoreAscent(db, only, snapshot);
      expect(getSession(db, id)).toMatchObject({ id, endedAt: null, ascents: [{ id: only.id }] });
    });
  });

  it("restores a discarded session as ended if another one has started", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      const only = createAscent(db, id, boulder("18:20"));
      const snapshot = deleteAscent(db, only.id)!;
      endSession(db, id); // discarded
      const next = startSession(db, t("19:00"));

      restoreAscent(db, only, snapshot);
      expect(getSession(db, id)).toMatchObject({ endedAt: t("18:20"), ascents: [{ id: only.id }] });
      expect(getActiveSession(db)?.id).toBe(next.id);
    });
  });

  it("deletes a session's climbs with it", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      createAscent(db, id, boulder("18:20"));
      deleteSession(db, id);
      expect(listAscents(db)).toEqual([]);
    });
  });

  it("lists the active session first, then the rest newest first", () => {
    withDb((db) => {
      replaceAllSessions(db, [
        { startedAt: t("08:00"), endedAt: t("09:00"), ascents: [boulder("09:00")] },
        { startedAt: t("12:00"), endedAt: t("13:00"), ascents: [boulder("13:00")] },
        { startedAt: t("06:00"), endedAt: null, ascents: [boulder("06:30")] },
      ]);
      expect(listSessions(db).map((s) => s.startedAt)).toEqual([t("06:00"), t("12:00"), t("08:00")]);
    });
  });

  it("replaces all data on import, fitting bounds to the climbs", () => {
    withDb((db) => {
      const { id } = startSession(db, t("05:00"));
      createAscent(db, id, boulder("05:10"));

      replaceAllSessions(db, [
        // End deliberately wrong in the file: it's re-fitted to the last climb.
        { startedAt: t("18:00"), endedAt: t("23:00"), ascents: [boulder("18:10", "V1"), boulder("19:00", "V5")] },
      ]);
      const sessions = listSessions(db);
      expect(sessions).toHaveLength(1);
      expect(sessions[0]).toMatchObject({ startedAt: t("18:00"), endedAt: t("19:00") });
      expect(sessions[0].ascents.map((a) => a.grade)).toEqual(["V5", "V1"]);
    });
  });

  it("rejects an import with more than one session in progress, keeping existing data", () => {
    withDb((db) => {
      const { id } = startSession(db, t("05:00"));
      expect(() =>
        replaceAllSessions(db, [
          { startedAt: t("08:00"), endedAt: null, ascents: [boulder("08:10")] },
          { startedAt: t("10:00"), endedAt: null, ascents: [boulder("10:10")] },
        ]),
      ).toThrow();
      expect(getActiveSession(db)?.id).toBe(id);
    });
  });
});
