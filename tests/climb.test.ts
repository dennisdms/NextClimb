import { describe, expect, it } from "vitest";
import { parseClimbInput } from "@/domain/climb";

const validRaw = {
  discipline: "bouldering",
  grade: "V4",
  timestamp: "2026-08-01T18:30",
  outcome: "flash",
};

describe("parseClimbInput", () => {
  it("accepts a well-formed climb and normalises the timestamp to a Date", () => {
    const result = parseClimbInput(validRaw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.discipline).toBe("bouldering");
    expect(result.value.grade).toBe("V4");
    expect(result.value.outcome).toBe("flash");
    expect(result.value.timestamp).toBeInstanceOf(Date);
    expect(result.value.timestamp.getTime()).not.toBeNaN();
  });

  it("rejects an unknown discipline", () => {
    const result = parseClimbInput({ ...validRaw, discipline: "boulder" });
    expect(result.ok).toBe(false);
  });

  it("rejects a grade that is off the discipline's scale", () => {
    // YDS grade submitted against bouldering.
    const result = parseClimbInput({ ...validRaw, grade: "5.11c" });
    expect(result.ok).toBe(false);
  });

  it("rejects a missing or unparseable timestamp", () => {
    expect(parseClimbInput({ ...validRaw, timestamp: "" }).ok).toBe(false);
    expect(parseClimbInput({ ...validRaw, timestamp: "not-a-date" }).ok).toBe(
      false,
    );
  });

  it("accepts an already-constructed Date for the timestamp", () => {
    const result = parseClimbInput({ ...validRaw, timestamp: new Date() });
    expect(result.ok).toBe(true);
  });

  it("requires one of the four outcomes", () => {
    for (const outcome of ["attempt", "flash", "send", "repeat"]) {
      expect(parseClimbInput({ ...validRaw, outcome }).ok).toBe(true);
    }
    expect(parseClimbInput({ ...validRaw, outcome: undefined }).ok).toBe(false);
    expect(parseClimbInput({ ...validRaw, outcome: "fell" }).ok).toBe(false);
  });

  it("drops fields outside the model", () => {
    const result = parseClimbInput({ ...validRaw, attempts: 3 } as Record<string, unknown>);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).not.toHaveProperty("attempts");
  });
});
