import { describe, expect, it } from "vitest";
import {
  enumeratePeriods,
  formatPeriod,
  periodKey,
  startOfPeriod,
} from "@/domain/period";

// A Wednesday: 2026-08-05. Local-time construction keeps the test in the same
// zone the production code buckets in.
const wed = new Date(2026, 7, 5, 14, 30);

describe("startOfPeriod", () => {
  it("snaps a day to its own local midnight", () => {
    const start = startOfPeriod(wed, "day");
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(7);
    expect(start.getDate()).toBe(5);
    expect(start.getHours()).toBe(0);
  });

  it("snaps a month to the 1st at local midnight", () => {
    const start = startOfPeriod(wed, "month");
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(7);
    expect(start.getDate()).toBe(1);
    expect(start.getHours()).toBe(0);
  });

  it("snaps a week back to the preceding Monday", () => {
    const start = startOfPeriod(wed, "week");
    // Monday of that week is 2026-08-03.
    expect(start.getDay()).toBe(1);
    expect(start.getDate()).toBe(3);
  });

  it("treats Monday as the start of its own week", () => {
    const monday = new Date(2026, 7, 3, 9, 0);
    expect(startOfPeriod(monday, "week").getDate()).toBe(3);
  });

  it("treats Sunday as the end of the week that began Monday", () => {
    const sunday = new Date(2026, 7, 9, 23, 0);
    expect(startOfPeriod(sunday, "week").getDate()).toBe(3);
  });
});

describe("periodKey", () => {
  it("keys days as YYYY-MM-DD", () => {
    expect(periodKey(wed, "day")).toBe("2026-08-05");
  });

  it("keys months as YYYY-MM", () => {
    expect(periodKey(wed, "month")).toBe("2026-08");
  });

  it("keys weeks as the Monday's YYYY-MM-DD", () => {
    expect(periodKey(wed, "week")).toBe("2026-08-03");
  });

  it("gives two days in the same week the same key", () => {
    const thu = new Date(2026, 7, 6, 8, 0);
    expect(periodKey(wed, "week")).toBe(periodKey(thu, "week"));
  });
});

describe("enumeratePeriods", () => {
  it("lists every day inclusive, gaps included", () => {
    const from = new Date(2026, 7, 5); // Wed
    const to = new Date(2026, 7, 8); // Sat
    expect(
      enumeratePeriods(from, to, "day").map((d) => periodKey(d, "day")),
    ).toEqual(["2026-08-05", "2026-08-06", "2026-08-07", "2026-08-08"]);
  });

  it("lists every month inclusive, gaps included", () => {
    const from = new Date(2026, 5, 15); // June
    const to = new Date(2026, 8, 2); // September
    expect(
      enumeratePeriods(from, to, "month").map((d) => periodKey(d, "month")),
    ).toEqual(["2026-06", "2026-07", "2026-08", "2026-09"]);
  });

  it("crosses a year boundary for weeks", () => {
    const from = new Date(2026, 11, 21); // Mon 2026-12-21
    const to = new Date(2027, 0, 4); // Mon 2027-01-04
    expect(
      enumeratePeriods(from, to, "week").map((d) => periodKey(d, "week")),
    ).toEqual(["2026-12-21", "2026-12-28", "2027-01-04"]);
  });

  it("returns a single bucket when from and to share it", () => {
    expect(enumeratePeriods(wed, wed, "month")).toHaveLength(1);
  });

  it("returns nothing when the range is reversed", () => {
    const later = new Date(2026, 9, 1);
    expect(enumeratePeriods(later, wed, "month")).toEqual([]);
  });
});

describe("formatPeriod", () => {
  it("labels days with month and day", () => {
    expect(formatPeriod(new Date(2026, 7, 5), "day")).toBe("Aug 5");
  });

  it("labels months with month and year", () => {
    expect(formatPeriod(new Date(2026, 7, 1), "month")).toBe("Aug 2026");
  });

  it("labels weeks with the Monday's month and day", () => {
    expect(formatPeriod(new Date(2026, 7, 3), "week")).toBe("Aug 3");
  });
});
