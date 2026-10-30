import { describe, expect, it } from "vitest";
import type { Climb } from "@/domain/climb";
import type { Grade } from "@/domain/grades";
import type { Outcome } from "@/domain/outcome";
import {
  climbPace,
  fitBounds,
  monthTotals,
  restDays,
  summarizeSession,
} from "@/domain/session";

const at = (iso: string) => ({ timestamp: new Date(iso) });

describe("fitBounds", () => {
  const start = new Date("2026-08-01T18:00:00Z");

  it("only ever moves the start earlier", () => {
    const fitted = fitBounds({ startedAt: start, endedAt: null }, [at("2026-08-01T17:30:00Z"), at("2026-08-01T19:00:00Z")]);
    expect(fitted).toEqual({ startedAt: new Date("2026-08-01T17:30:00Z"), endedAt: null });
    const later = fitBounds({ startedAt: start, endedAt: null }, [at("2026-08-01T19:00:00Z")]);
    expect(later.startedAt).toEqual(start);
  });

  it("ends an ended session at its last climb", () => {
    const fitted = fitBounds({ startedAt: start, endedAt: start }, [at("2026-08-01T19:00:00Z"), at("2026-08-01T18:30:00Z")]);
    expect(fitted.endedAt).toEqual(new Date("2026-08-01T19:00:00Z"));
  });

  it("keeps the bounds of a session without climbs", () => {
    const session = { startedAt: start, endedAt: new Date("2026-08-01T20:00:00Z") };
    expect(fitBounds(session, [])).toEqual(session);
  });
});

describe("summarizeSession", () => {
  const climb = (discipline: Climb["discipline"], grade: string, outcome: Outcome = "send"): Climb => ({
    timestamp: new Date("2026-08-01T18:00:00Z"),
    discipline,
    grade: grade as Grade,
    outcome,
  });
  const tally = (counts: Partial<Record<Outcome, number>>) => ({ attempt: 0, repeat: 0, send: 0, flash: 0, ...counts });

  it("counts per discipline and outcome, and finds the hardest by grade order, not string order", () => {
    const summary = summarizeSession([
      climb("sport", "5.9", "flash"),
      climb("sport", "5.10a"),
      climb("bouldering", "V10", "repeat"),
      climb("bouldering", "V9"),
    ]);
    expect(summary).toEqual({
      total: 4,
      disciplines: [
        { discipline: "bouldering", count: 2, outcomes: tally({ repeat: 1, send: 1 }), hardest: "V10" },
        { discipline: "sport", count: 2, outcomes: tally({ flash: 1, send: 1 }), hardest: "5.10a" },
      ],
    });
  });

  it("never takes the hardest grade from an attempt", () => {
    const summary = summarizeSession([
      climb("bouldering", "V8", "attempt"),
      climb("bouldering", "V5"),
      climb("sport", "5.12a", "attempt"),
    ]);
    expect(summary.disciplines).toEqual([
      { discipline: "bouldering", count: 2, outcomes: tally({ attempt: 1, send: 1 }), hardest: "V5" },
      { discipline: "sport", count: 1, outcomes: tally({ attempt: 1 }), hardest: null },
    ]);
  });

  it("is empty for a session without climbs", () => {
    expect(summarizeSession([])).toEqual({ total: 0, disciplines: [] });
  });
});

describe("climbPace", () => {
  it("has nothing before the first climb", () => {
    expect(climbPace([])).toEqual({ lastAt: null, averageGapMs: null });
  });

  it("has a last climb but no average after one", () => {
    expect(climbPace([at("2026-08-01T18:00:00Z")])).toEqual({
      lastAt: new Date("2026-08-01T18:00:00Z"),
      averageGapMs: null,
    });
  });

  it("averages the gaps between consecutive climbs, in any order", () => {
    const pace = climbPace([
      at("2026-08-01T18:10:00Z"),
      at("2026-08-01T18:00:00Z"),
      at("2026-08-01T18:04:00Z"),
    ]);
    expect(pace.lastAt).toEqual(new Date("2026-08-01T18:10:00Z"));
    expect(pace.averageGapMs).toBe(5 * 60 * 1000);
  });
});

// Local-time constructors, so these hold in any timezone.
const local = (month: number, day: number, hour: number, minute = 0) => new Date(2026, month - 1, day, hour, minute);

describe("restDays", () => {
  it("is 0 for a session earlier today", () => {
    expect(restDays({ startedAt: local(10, 1, 9), endedAt: local(10, 1, 11) }, local(10, 1, 20))).toBe(0);
  });

  it("counts calendar days, not 24-hour spans", () => {
    expect(restDays({ startedAt: local(9, 30, 21), endedAt: local(9, 30, 23) }, local(10, 1, 1))).toBe(1);
    expect(restDays({ startedAt: local(9, 28, 18), endedAt: local(9, 28, 21) }, local(10, 1, 8))).toBe(3);
  });

  it("measures from the start of a session still open", () => {
    expect(restDays({ startedAt: local(9, 29, 18), endedAt: null }, local(10, 1, 8))).toBe(2);
  });
});

describe("monthTotals", () => {
  it("totals only the ended sessions started in now's month", () => {
    const totals = monthTotals(
      [
        { startedAt: local(9, 30, 18), endedAt: local(9, 30, 20), climbs: 9 }, // last month
        { startedAt: local(10, 1, 9), endedAt: local(10, 1, 10, 30), climbs: 5 },
        { startedAt: local(10, 3, 18), endedAt: local(10, 3, 19), climbs: 4 },
        { startedAt: local(10, 4, 18), endedAt: null, climbs: 2 }, // in progress
      ],
      local(10, 4, 19),
    );
    expect(totals).toEqual({ sessions: 2, climbs: 9, durationMs: 150 * 60 * 1000 });
  });

  it("is all zero for an empty month", () => {
    expect(monthTotals([], local(10, 1, 8))).toEqual({ sessions: 0, climbs: 0, durationMs: 0 });
  });
});
