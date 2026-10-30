import { describe, expect, it } from "vitest";
import type { Climb } from "@/domain/climb";
import type { Discipline } from "@/domain/discipline";
import type { Grade } from "@/domain/grades";
import type { Outcome } from "@/domain/outcome";
import {
  gradePyramid,
  maxGradePerPeriod,
  volumePerPeriod,
  withinWindow,
} from "@/domain/stats";

function climb(
  discipline: Discipline,
  grade: string,
  iso: string,
  outcome: Outcome = "send",
): Climb {
  return { discipline, grade: grade as Grade, timestamp: new Date(iso), outcome };
}

const tally = (counts: Partial<Record<Outcome, number>>) => ({
  attempt: 0,
  repeat: 0,
  send: 0,
  flash: 0,
  ...counts,
});

describe("withinWindow", () => {
  const now = new Date("2026-08-02T12:00:00");
  const data = [
    climb("bouldering", "V1", "2026-08-02T08:00:00"), // earlier today
    climb("bouldering", "V2", "2026-08-01T10:00:00"), // 1 day ago
    climb("bouldering", "V3", "2026-06-01T10:00:00"), // ~62 days ago
    climb("bouldering", "V4", "2025-08-01T10:00:00"), // ~1 year ago
  ];

  it("keeps only climbs since local midnight for today", () => {
    const kept = withinWindow(data, "today", now);
    expect(kept.map((a) => a.grade)).toEqual(["V1"]);
  });

  it("keeps only climbs inside a 30-day window", () => {
    const kept = withinWindow(data, "30d", now);
    expect(kept.map((a) => a.grade)).toEqual(["V1", "V2"]);
  });

  it("widens with the window", () => {
    expect(withinWindow(data, "1y", now)).toHaveLength(3);
    expect(withinWindow(data, "all", now)).toHaveLength(4);
  });
});

describe("gradePyramid", () => {
  it("counts climbs per grade and outcome in scale order for one discipline", () => {
    const data = [
      climb("bouldering", "V4", "2026-08-01T10:00:00", "flash"),
      climb("bouldering", "V2", "2026-08-01T11:00:00"),
      climb("bouldering", "V4", "2026-08-01T12:00:00", "repeat"),
      climb("sport", "5.10a", "2026-08-01T13:00:00"), // different scale, ignored
    ];
    expect(gradePyramid(data, "bouldering")).toEqual([
      { grade: "V2", count: 1, counts: tally({ send: 1 }), isTarget: false },
      { grade: "V3", count: 0, counts: tally({}), isTarget: false }, // gap kept so the shape shows
      { grade: "V4", count: 2, counts: tally({ flash: 1, repeat: 1 }), isTarget: false },
      { grade: "V5", count: 0, counts: tally({}), isTarget: true }, // next grade to aim for
    ]);
  });

  it("aims the target above the hardest ascent, flagging a row attempts already reach", () => {
    const data = [
      climb("bouldering", "V3", "2026-08-01T10:00:00"),
      climb("bouldering", "V4", "2026-08-01T11:00:00", "attempt"),
      climb("bouldering", "V6", "2026-08-01T12:00:00", "attempt"),
    ];
    expect(gradePyramid(data, "bouldering").map((b) => [b.grade, b.count, b.isTarget])).toEqual([
      ["V3", 1, false],
      ["V4", 1, true],
      ["V5", 0, false],
      ["V6", 1, false],
    ]);
  });

  it("has no target when the discipline has only attempts", () => {
    const data = [climb("bouldering", "V4", "2026-08-01T10:00:00", "attempt")];
    expect(gradePyramid(data, "bouldering")).toEqual([
      { grade: "V4", count: 1, counts: tally({ attempt: 1 }), isTarget: false },
    ]);
  });

  it("omits the target row when the hardest ascent is the scale ceiling", () => {
    const data = [climb("bouldering", "V17", "2026-08-01T10:00:00")];
    expect(gradePyramid(data, "bouldering")).toEqual([
      { grade: "V17", count: 1, counts: tally({ send: 1 }), isTarget: false },
    ]);
  });

  it("returns nothing for a discipline with no climbs", () => {
    const data = [climb("sport", "5.10a", "2026-08-01T13:00:00")];
    expect(gradePyramid(data, "bouldering")).toEqual([]);
  });
});

describe("maxGradePerPeriod", () => {
  it("plots the hardest send per period using true grade order", () => {
    const data = [
      climb("bouldering", "V2", "2026-08-03T10:00:00"), // wk of Aug 3
      climb("bouldering", "V10", "2026-08-04T10:00:00"), // wk of Aug 3 (harder)
      climb("bouldering", "V5", "2026-08-11T10:00:00"), // wk of Aug 10
    ];
    const points = maxGradePerPeriod(data, "bouldering", "week");
    expect(points.map((p) => p.grade)).toEqual(["V10", "V5"]);
    // V10 must beat V2 despite "V10" < "V2" lexically.
    expect(points[0].grade).toBe("V10");
  });

  it("ignores attempts, and reports the best outcome among equally hard ascents", () => {
    const data = [
      climb("bouldering", "V9", "2026-08-03T10:00:00", "attempt"),
      climb("bouldering", "V5", "2026-08-03T11:00:00", "repeat"),
      climb("bouldering", "V5", "2026-08-03T12:00:00", "flash"),
      climb("bouldering", "V5", "2026-08-04T12:00:00"),
    ];
    const points = maxGradePerPeriod(data, "bouldering", "week");
    expect(points.map((p) => [p.grade, p.outcome])).toEqual([["V5", "flash"]]);
  });

  it("returns nothing when a discipline has only attempts", () => {
    const data = [climb("bouldering", "V5", "2026-08-03T10:00:00", "attempt")];
    expect(maxGradePerPeriod(data, "bouldering", "week")).toEqual([]);
  });

  it("breaks (null) over empty periods rather than interpolating", () => {
    const data = [
      climb("bouldering", "V3", "2026-06-10T10:00:00"), // June
      climb("bouldering", "V6", "2026-08-10T10:00:00"), // August
    ];
    const points = maxGradePerPeriod(data, "bouldering", "month");
    expect(points.map((p) => p.label)).toEqual(["Jun 2026", "Jul 2026", "Aug 2026"]);
    expect(points.map((p) => p.grade)).toEqual(["V3", null, "V6"]);
    expect(points[1].order).toBeNull();
  });

  it("returns nothing for a discipline with no climbs", () => {
    expect(maxGradePerPeriod([], "sport", "month")).toEqual([]);
  });
});

describe("volumePerPeriod", () => {
  it("splits climbs per period by discipline and outcome, attempts included", () => {
    const data = [
      climb("bouldering", "V2", "2026-08-03T10:00:00"), // wk Aug 3
      climb("sport", "5.10a", "2026-08-04T10:00:00", "attempt"), // wk Aug 3
      climb("bouldering", "V3", "2026-08-18T10:00:00", "flash"), // wk Aug 17
    ];
    const points = volumePerPeriod(data, ["bouldering", "sport"], "week");
    expect(points.map((p) => p["bouldering:send"])).toEqual([1, 0, 0]);
    expect(points.map((p) => p["bouldering:flash"])).toEqual([0, 0, 1]);
    expect(points.map((p) => p["sport:attempt"])).toEqual([1, 0, 0]); // empty middle week = 0
  });

  it("excludes disciplines not in the set", () => {
    const data = [
      climb("bouldering", "V2", "2026-08-03T10:00:00"),
      climb("sport", "5.10a", "2026-08-04T10:00:00"),
    ];
    const points = volumePerPeriod(data, ["bouldering"], "week");
    // Every discipline × outcome is keyed; the excluded sport climb leaves sport at 0.
    expect(points).toHaveLength(1);
    expect(points[0]["bouldering:send"]).toBe(1);
    expect(points[0]["sport:send"]).toBe(0);
    expect(Object.keys(points[0])).toHaveLength(2 + 12);
  });

  it("buckets on the same boundaries as the max-grade view", () => {
    const data = [
      climb("bouldering", "V2", "2026-08-03T10:00:00"),
      climb("bouldering", "V4", "2026-08-17T10:00:00"),
    ];
    const vol = volumePerPeriod(data, ["bouldering"], "week");
    const max = maxGradePerPeriod(data, "bouldering", "week");
    expect(vol.map((p) => p.label)).toEqual(max.map((p) => p.label));
  });

  it("returns nothing when no climb matches", () => {
    expect(volumePerPeriod([], ["bouldering"], "month")).toEqual([]);
  });
});
