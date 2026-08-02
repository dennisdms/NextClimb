import { describe, expect, it } from "vitest";
import { parseAscentInput } from "@/domain/ascent";

const validRaw = {
  discipline: "bouldering",
  grade: "V4",
  timestamp: "2026-08-01T18:30",
};

describe("parseAscentInput", () => {
  it("accepts a well-formed ascent and normalises the timestamp to a Date", () => {
    const result = parseAscentInput(validRaw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.discipline).toBe("bouldering");
    expect(result.value.grade).toBe("V4");
    expect(result.value.timestamp).toBeInstanceOf(Date);
    expect(result.value.timestamp.getTime()).not.toBeNaN();
  });

  it("rejects an unknown discipline", () => {
    const result = parseAscentInput({ ...validRaw, discipline: "attempt" });
    expect(result.ok).toBe(false);
  });

  it("rejects a grade that is off the discipline's scale", () => {
    // YDS grade submitted against bouldering.
    const result = parseAscentInput({ ...validRaw, grade: "5.11c" });
    expect(result.ok).toBe(false);
  });

  it("rejects a missing or unparseable timestamp", () => {
    expect(parseAscentInput({ ...validRaw, timestamp: "" }).ok).toBe(false);
    expect(parseAscentInput({ ...validRaw, timestamp: "not-a-date" }).ok).toBe(
      false,
    );
  });

  it("accepts an already-constructed Date for the timestamp", () => {
    const result = parseAscentInput({ ...validRaw, timestamp: new Date() });
    expect(result.ok).toBe(true);
  });

  it("does not accept any attempt/outcome fields (they are simply ignored)", () => {
    const result = parseAscentInput({
      ...validRaw,
      outcome: "fell",
      attempts: 3,
    } as Record<string, unknown>);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).not.toHaveProperty("outcome");
    expect(result.value).not.toHaveProperty("attempts");
  });
});
