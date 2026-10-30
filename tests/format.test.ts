import { describe, expect, it } from "vitest";
import { formatElapsed, outcomeBreakdown } from "@/app/format";

describe("formatElapsed", () => {
  it("shows minutes and seconds under an hour", () => {
    expect(formatElapsed(7_000)).toBe("0:07");
    expect(formatElapsed((42 * 60 + 13) * 1000 + 999)).toBe("42:13");
  });

  it("adds hours from an hour on", () => {
    expect(formatElapsed(3600_000)).toBe("1:00:00");
    expect(formatElapsed((3600 + 2 * 60 + 5) * 1000)).toBe("1:02:05");
  });

  it("clamps negative spans (clock skew) to zero", () => {
    expect(formatElapsed(-5_000)).toBe("0:00");
  });
});

describe("outcomeBreakdown", () => {
  it("lists outcomes strongest first, skipping empty ones, with plurals", () => {
    expect(outcomeBreakdown({ attempt: 3, repeat: 0, send: 1, flash: 2 })).toBe("2 flashes · 1 send · 3 attempts");
  });
});
