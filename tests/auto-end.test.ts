import { describe, expect, it } from "vitest";
import type { Climb } from "@/domain/climb";
import type { Grade } from "@/domain/grades";
import { autoEndAt, DEFAULT_AUTO_END_MINUTES, parseAutoEnd } from "@/domain/session";
import { createClimb } from "@/repo/climbs";
import { autoEndIdleSession, getActiveSession, getSession, listSessions, startSession } from "@/repo/sessions";
import { getAutoEndMinutes, setAutoEndMinutes } from "@/repo/preferences";
import { openDb } from "./helpers/db";

const t = (hhmm: string) => new Date(`2026-08-01T${hhmm}:00Z`);
const boulder = (hhmm: string): Climb => ({
  timestamp: t(hhmm),
  discipline: "bouldering",
  grade: "V3" as Grade,
  outcome: "send",
});

function withDb(fn: (db: ReturnType<typeof openDb>["db"]) => void) {
  const { db, close } = openDb();
  try {
    fn(db);
  } finally {
    close();
  }
}

describe("autoEndAt", () => {
  const session = { startedAt: t("18:00"), endedAt: null, lastActiveAt: t("18:30") };

  it("is the timeout after the latest activity", () => {
    expect(autoEndAt(session, [boulder("18:10")], 60)).toEqual(t("19:30"));
    expect(autoEndAt(session, [boulder("18:45")], 60)).toEqual(t("19:45"));
  });

  it("falls back to the start and climbs without a recorded activity", () => {
    expect(autoEndAt({ ...session, lastActiveAt: null }, [], 30)).toEqual(t("18:30"));
    expect(autoEndAt({ ...session, lastActiveAt: null }, [boulder("18:20")], 30)).toEqual(t("18:50"));
  });

  it("is null when auto-ending is off", () => {
    expect(autoEndAt(session, [], null)).toBeNull();
  });
});

describe("parseAutoEnd", () => {
  it("accepts only the offered options", () => {
    expect(parseAutoEnd("60")).toBe(60);
    expect(parseAutoEnd("off")).toBeNull();
    expect(parseAutoEnd("45")).toBeUndefined();
    expect(parseAutoEnd("")).toBeUndefined();
    expect(parseAutoEnd(undefined)).toBeUndefined();
  });
});

describe("auto-end setting", () => {
  it("defaults to an hour and persists changes", () => {
    withDb((db) => {
      expect(getAutoEndMinutes(db)).toBe(DEFAULT_AUTO_END_MINUTES);
      expect(DEFAULT_AUTO_END_MINUTES).toBe(60);
      setAutoEndMinutes(db, 120);
      expect(getAutoEndMinutes(db)).toBe(120);
      setAutoEndMinutes(db, null);
      expect(getAutoEndMinutes(db)).toBeNull();
    });
  });
});

describe("autoEndIdleSession", () => {
  it("leaves a session active until its deadline", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      createClimb(db, id, boulder("18:20"), t("18:20"));
      const check = autoEndIdleSession(db, t("19:19"), 60);
      expect(check).toMatchObject({ status: "active", endsAt: t("19:20") });
      expect(getActiveSession(db)?.id).toBe(id);
    });
  });

  it("ends an idle session at its last climb", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      createClimb(db, id, boulder("18:20"), t("18:20"));
      expect(autoEndIdleSession(db, t("19:20"), 60)).toEqual({ status: "ended", id });
      expect(getActiveSession(db)).toBeNull();
      expect(getSession(db, id)?.endedAt).toEqual(t("18:20"));
    });
  });

  it("discards an idle session with no climbs", () => {
    withDb((db) => {
      startSession(db, t("18:00"));
      expect(autoEndIdleSession(db, t("19:00"), 60).status).toBe("ended");
      expect(listSessions(db)).toHaveLength(0);
    });
  });

  it("times a backdated climb from when it was logged", () => {
    withDb((db) => {
      const { id } = startSession(db, t("18:00"));
      createClimb(db, id, boulder("18:05"), t("19:30"));
      expect(autoEndIdleSession(db, t("20:00"), 60).status).toBe("active");
    });
  });

  it("never ends a session when auto-ending is off", () => {
    withDb((db) => {
      startSession(db, t("18:00"));
      expect(autoEndIdleSession(db, new Date("2026-08-09T00:00:00Z"), null)).toMatchObject({
        status: "active",
        endsAt: null,
      });
    });
  });

  it("reports no session when none is in progress", () => {
    withDb((db) => {
      expect(autoEndIdleSession(db, t("18:00"), 60)).toEqual({ status: "none" });
    });
  });
});
