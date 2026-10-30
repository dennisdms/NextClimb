import { describe, expect, it } from "vitest";
import { parseCsvImport, type SessionWithClimbs, sessionsToCsv } from "@/domain/csv";
import type { Grade } from "@/domain/grades";

const HEADER = "session,session_start,session_end,timestamp,discipline,grade,outcome\r\n";

const sessions: SessionWithClimbs[] = [
  {
    startedAt: new Date("2026-07-01T09:50:00Z"),
    endedAt: new Date("2026-07-01T10:30:00Z"),
    climbs: [
      { timestamp: new Date("2026-07-01T10:00:00Z"), discipline: "sport", grade: "5.10a" as Grade, outcome: "flash" },
      { timestamp: new Date("2026-07-01T10:30:00Z"), discipline: "top-rope", grade: "5.11b" as Grade, outcome: "attempt" },
    ],
  },
  {
    startedAt: new Date("2026-08-01T18:00:00Z"),
    endedAt: null,
    climbs: [
      { timestamp: new Date("2026-08-01T18:30:00Z"), discipline: "bouldering", grade: "V4" as Grade, outcome: "repeat" },
    ],
  },
];

describe("sessionsToCsv", () => {
  it("emits a header-only CSV for no sessions", () => {
    expect(sessionsToCsv([])).toBe(HEADER);
  });

  it("writes one row per climb carrying its session's bounds", () => {
    expect(sessionsToCsv(sessions)).toBe(
      HEADER +
        "1,2026-07-01T09:50:00.000Z,2026-07-01T10:30:00.000Z,2026-07-01T10:00:00.000Z,sport,5.10a,flash\r\n" +
        "1,2026-07-01T09:50:00.000Z,2026-07-01T10:30:00.000Z,2026-07-01T10:30:00.000Z,top-rope,5.11b,attempt\r\n" +
        "2,2026-08-01T18:00:00.000Z,,2026-08-01T18:30:00.000Z,bouldering,V4,repeat\r\n",
    );
  });
});

describe("parseCsvImport", () => {
  it("round-trips an export, including the session in progress", () => {
    const result = parseCsvImport(`﻿${sessionsToCsv(sessions)}`);
    expect(result).toEqual({ ok: true, sessions });
  });

  it("rejects an unknown outcome", () => {
    const result = parseCsvImport(
      HEADER + "1,2026-07-01T09:50:00.000Z,,2026-07-01T10:00:00.000Z,sport,5.10a,onsight\r\n",
    );
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/^Row 2:/) });
  });

  it("rejects an older export without the outcome column", () => {
    const result = parseCsvImport(
      "session,session_start,session_end,timestamp,discipline,grade\r\n" +
        "1,2026-07-01T09:50:00.000Z,2026-07-01T10:30:00.000Z,2026-07-01T10:00:00.000Z,sport,5.10a\r\n",
    );
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/Unrecognized header/) });
  });

  it("accepts quoted fields", () => {
    const result = parseCsvImport(
      HEADER + '"1","2026-07-01T09:50:00.000Z","","2026-07-01T10:00:00.000Z","sport","5.10a","send"\r\n',
    );
    expect(result.ok).toBe(true);
  });

  it("rejects an unknown header", () => {
    const result = parseCsvImport("when,what\n1,2\n");
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/Unrecognized header/) });
  });

  it("rejects the whole file on an invalid row, naming its line", () => {
    const result = parseCsvImport(
      HEADER +
        "1,2026-07-01T09:50:00.000Z,,2026-07-01T10:00:00.000Z,sport,5.10a,send\r\n" +
        "1,2026-07-01T09:50:00.000Z,,2026-07-01T11:00:00.000Z,bouldering,5.10a,send\r\n",
    );
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/^Row 3:/) });
  });

  it("rejects more than one session in progress", () => {
    const result = parseCsvImport(
      HEADER +
        "1,2026-07-01T09:50:00.000Z,,2026-07-01T10:00:00.000Z,sport,5.10a,send\r\n" +
        "2,2026-08-01T18:00:00.000Z,,2026-08-01T18:30:00.000Z,bouldering,V4,send\r\n",
    );
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/more than one/) });
  });

  it("rejects an empty file", () => {
    expect(parseCsvImport("").ok).toBe(false);
  });
});
