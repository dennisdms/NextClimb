import { describe, expect, it } from "vitest";
import type { Ascent } from "@/domain/ascent";
import type { Discipline } from "@/domain/discipline";
import type { Grade } from "@/domain/grades";
import {
  gradePyramid,
  maxGradePerPeriod,
  volumePerPeriod,
  withinWindow,
} from "@/domain/stats";

function ascent(
  discipline: Discipline,
  grade: string,
  iso: string,
): Ascent {
  return { discipline, grade: grade as Grade, timestamp: new Date(iso) };
}

describe("withinWindow", () => {
  const now = new Date("2026-08-02T12:00:00");
  const data = [
    ascent("bouldering", "V1", "2026-08-02T08:00:00"), // earlier today
    ascent("bouldering", "V2", "2026-08-01T10:00:00"), // 1 day ago
    ascent("bouldering", "V3", "2026-06-01T10:00:00"), // ~62 days ago
    ascent("bouldering", "V4", "2025-08-01T10:00:00"), // ~1 year ago
  ];

  it("keeps only ascents since local midnight for today", () => {
    const kept = withinWindow(data, "today", now);
    expect(kept.map((a) => a.grade)).toEqual(["V1"]);
  });

  it("keeps only ascents inside a 30-day window", () => {
    const kept = withinWindow(data, "30d", now);
    expect(kept.map((a) => a.grade)).toEqual(["V1", "V2"]);
  });

  it("widens with the window", () => {
    expect(withinWindow(data, "1y", now)).toHaveLength(3);
    expect(withinWindow(data, "all", now)).toHaveLength(4);
  });
});

describe("gradePyramid", () => {
  it("counts ascents per grade in scale order for one discipline", () => {
    const data = [
      ascent("bouldering", "V4", "2026-08-01T10:00:00"),
      ascent("bouldering", "V2", "2026-08-01T11:00:00"),
      ascent("bouldering", "V4", "2026-08-01T12:00:00"),
      ascent("sport", "5.10a", "2026-08-01T13:00:00"), // different scale, ignored
    ];
    expect(gradePyramid(data, "bouldering")).toEqual([
      { grade: "V2", count: 1, isTarget: false },
      { grade: "V3", count: 0, isTarget: false }, // gap kept so the shape shows
      { grade: "V4", count: 2, isTarget: false },
      { grade: "V5", count: 0, isTarget: true }, // next grade to aim for
    ]);
  });

  it("omits the target row when the hardest send is the scale ceiling", () => {
    const data = [ascent("bouldering", "V17", "2026-08-01T10:00:00")];
    expect(gradePyramid(data, "bouldering")).toEqual([
      { grade: "V17", count: 1, isTarget: false },
    ]);
  });

  it("returns nothing for a discipline with no ascents", () => {
    const data = [ascent("sport", "5.10a", "2026-08-01T13:00:00")];
    expect(gradePyramid(data, "bouldering")).toEqual([]);
  });
});

describe("maxGradePerPeriod", () => {
  it("plots the hardest send per period using true grade order", () => {
    const data = [
      ascent("bouldering", "V2", "2026-08-03T10:00:00"), // wk of Aug 3
      ascent("bouldering", "V10", "2026-08-04T10:00:00"), // wk of Aug 3 (harder)
      ascent("bouldering", "V5", "2026-08-11T10:00:00"), // wk of Aug 10
    ];
    const points = maxGradePerPeriod(data, "bouldering", "week");
    expect(points.map((p) => p.grade)).toEqual(["V10", "V5"]);
    // V10 must beat V2 despite "V10" < "V2" lexically.
    expect(points[0].grade).toBe("V10");
  });

  it("breaks (null) over empty periods rather than interpolating", () => {
    const data = [
      ascent("bouldering", "V3", "2026-06-10T10:00:00"), // June
      ascent("bouldering", "V6", "2026-08-10T10:00:00"), // August
    ];
    const points = maxGradePerPeriod(data, "bouldering", "month");
    expect(points.map((p) => p.label)).toEqual(["Jun 2026", "Jul 2026", "Aug 2026"]);
    expect(points.map((p) => p.grade)).toEqual(["V3", null, "V6"]);
    expect(points[1].order).toBeNull();
  });

  it("returns nothing for a discipline with no ascents", () => {
    expect(maxGradePerPeriod([], "sport", "month")).toEqual([]);
  });
});

describe("volumePerPeriod", () => {
  it("splits ascents per period by discipline", () => {
    const data = [
      ascent("bouldering", "V2", "2026-08-03T10:00:00"), // wk Aug 3
      ascent("sport", "5.10a", "2026-08-04T10:00:00"), // wk Aug 3
      ascent("bouldering", "V3", "2026-08-18T10:00:00"), // wk Aug 17
    ];
    const points = volumePerPeriod(data, ["bouldering", "sport"], "week");
    expect(points.map((p) => p.bouldering)).toEqual([1, 0, 1]);
    expect(points.map((p) => p.sport)).toEqual([1, 0, 0]); // empty middle week = 0
  });

  it("excludes disciplines not in the set", () => {
    const data = [
      ascent("bouldering", "V2", "2026-08-03T10:00:00"),
      ascent("sport", "5.10a", "2026-08-04T10:00:00"),
    ];
    const points = volumePerPeriod(data, ["bouldering"], "week");
    expect(points).toEqual([
      // Every discipline is keyed; the excluded sport ascent leaves sport at 0.
      { start: expect.any(Date), label: "Aug 3", bouldering: 1, sport: 0, "top-rope": 0 },
    ]);
  });

  it("buckets on the same boundaries as the max-grade view", () => {
    const data = [
      ascent("bouldering", "V2", "2026-08-03T10:00:00"),
      ascent("bouldering", "V4", "2026-08-17T10:00:00"),
    ];
    const vol = volumePerPeriod(data, ["bouldering"], "week");
    const max = maxGradePerPeriod(data, "bouldering", "week");
    expect(vol.map((p) => p.label)).toEqual(max.map((p) => p.label));
  });

  it("returns nothing when no ascent matches", () => {
    expect(volumePerPeriod([], ["bouldering"], "month")).toEqual([]);
  });
});
