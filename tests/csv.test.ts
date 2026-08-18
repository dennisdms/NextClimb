import { describe, expect, it } from "vitest";
import { ascentsToCsv } from "@/domain/csv";
import type { Grade } from "@/domain/grades";

describe("ascentsToCsv", () => {
  it("emits a header-only CSV for no ascents", () => {
    expect(ascentsToCsv([])).toBe("timestamp,discipline,grade\r\n");
  });

  it("serializes ascents in the given order with ISO timestamps", () => {
    const csv = ascentsToCsv([
      {
        timestamp: new Date("2026-07-01T10:00:00Z"),
        discipline: "sport",
        grade: "5.10a" as Grade,
      },
      {
        timestamp: new Date("2026-08-01T18:30:00Z"),
        discipline: "bouldering",
        grade: "V4" as Grade,
      },
    ]);

    expect(csv).toBe(
      "timestamp,discipline,grade\r\n" +
        "2026-07-01T10:00:00.000Z,sport,5.10a\r\n" +
        "2026-08-01T18:30:00.000Z,bouldering,V4\r\n",
    );
  });
});
