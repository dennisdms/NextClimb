import { describe, expect, it } from "vitest";
import { DISCIPLINES, isDiscipline } from "@/domain/discipline";
import {
  compareGrades,
  gradeOrder,
  gradesFor,
  isValidGrade,
} from "@/domain/grades";

describe("disciplines", () => {
  it("has exactly the three canonical values", () => {
    expect(DISCIPLINES).toEqual(["bouldering", "sport", "top-rope"]);
  });

  it("recognises valid disciplines and rejects others", () => {
    expect(isDiscipline("bouldering")).toBe(true);
    expect(isDiscipline("sport")).toBe(true);
    expect(isDiscipline("top-rope")).toBe(true);
    expect(isDiscipline("toprope")).toBe(false);
    expect(isDiscipline("attempt")).toBe(false);
    expect(isDiscipline("")).toBe(false);
  });
});

describe("gradesFor", () => {
  it("uses the V-scale V0..V17 for bouldering, easiest first", () => {
    const grades = gradesFor("bouldering");
    expect(grades[0]).toBe("V0");
    expect(grades.at(-1)).toBe("V17");
    expect(grades).toHaveLength(18);
  });

  it("uses YDS 5.6..5.15d for the roped disciplines, easiest first", () => {
    for (const discipline of ["sport", "top-rope"] as const) {
      const grades = gradesFor(discipline);
      expect(grades[0]).toBe("5.6");
      expect(grades.at(-1)).toBe("5.15d");
      // 5.6..5.9 (4) + 5.10a..5.15d (6 numbers * 4 letters = 24)
      expect(grades).toHaveLength(28);
    }
  });

  it("orders YDS numerically, not lexically (5.9 before 5.10a)", () => {
    const grades = gradesFor("sport");
    expect(grades.indexOf("5.9")).toBeLessThan(grades.indexOf("5.10a"));
    expect(grades.indexOf("5.10d")).toBeLessThan(grades.indexOf("5.11a"));
  });
});

describe("isValidGrade", () => {
  it("accepts grades from the discipline's own scale", () => {
    expect(isValidGrade("bouldering", "V5")).toBe(true);
    expect(isValidGrade("sport", "5.11c")).toBe(true);
    expect(isValidGrade("top-rope", "5.7")).toBe(true);
  });

  it("rejects grades from the wrong scale or off-scale", () => {
    expect(isValidGrade("bouldering", "5.11c")).toBe(false); // YDS on a V-scale
    expect(isValidGrade("sport", "V5")).toBe(false); // V-scale on YDS
    expect(isValidGrade("bouldering", "V18")).toBe(false); // off the top
    expect(isValidGrade("sport", "5.5")).toBe(false); // below the floor
    expect(isValidGrade("sport", "5.9a")).toBe(false); // no letters below 5.10
    expect(isValidGrade("bouldering", "")).toBe(false);
  });
});

describe("gradeOrder / compareGrades", () => {
  it("returns a sortable ordinal within a discipline", () => {
    expect(gradeOrder("bouldering", "V0")).toBe(0);
    expect(gradeOrder("bouldering", "V10")).toBeGreaterThan(
      gradeOrder("bouldering", "V9"),
    );
    expect(gradeOrder("sport", "5.10a")).toBeGreaterThan(
      gradeOrder("sport", "5.9"),
    );
  });

  it("throws on an invalid grade rather than guessing an order", () => {
    expect(() => gradeOrder("bouldering", "V99")).toThrow();
  });

  it("compareGrades sorts a shuffled list back into scale order", () => {
    const shuffled = ["5.12a", "5.9", "5.10d", "5.6", "5.11b"];
    const sorted = [...shuffled].sort((a, b) =>
      compareGrades("sport", a, b),
    );
    expect(sorted).toEqual(["5.6", "5.9", "5.10d", "5.11b", "5.12a"]);
  });
});
