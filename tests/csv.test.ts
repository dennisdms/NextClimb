import { describe, expect, it } from "vitest";
import { parseCsvImport, type SessionWithAscents, sessionsToCsv } from "@/domain/csv";
import type { Grade } from "@/domain/grades";

const HEADER = "session,session_start,session_end,timestamp,discipline,grade\r\n";

const sessions: SessionWithAscents[] = [
  {
    startedAt: new Date("2026-07-01T09:50:00Z"),
    endedAt: new Date("2026-07-01T10:30:00Z"),
    ascents: [
      { timestamp: new Date("2026-07-01T10:00:00Z"), discipline: "sport", grade: "5.10a" as Grade },
      { timestamp: new Date("2026-07-01T10:30:00Z"), discipline: "top-rope", grade: "5.11b" as Grade },
    ],
  },
  {
    startedAt: new Date("2026-08-01T18:00:00Z"),
    endedAt: null,
    ascents: [
      { timestamp: new Date("2026-08-01T18:30:00Z"), discipline: "bouldering", grade: "V4" as Grade },
    ],
  },
];

describe("sessionsToCsv", () => {
  it("emits a header-only CSV for no sessions", () => {
    expect(sessionsToCsv([])).toBe(HEADER);
  });

  it("writes one row per ascent carrying its session's bounds", () => {
    expect(sessionsToCsv(sessions)).toBe(
      HEADER +
        "1,2026-07-01T09:50:00.000Z,2026-07-01T10:30:00.000Z,2026-07-01T10:00:00.000Z,sport,5.10a\r\n" +
        "1,2026-07-01T09:50:00.000Z,2026-07-01T10:30:00.000Z,2026-07-01T10:30:00.000Z,top-rope,5.11b\r\n" +
        "2,2026-08-01T18:00:00.000Z,,2026-08-01T18:30:00.000Z,bouldering,V4\r\n",
    );
  });
});

describe("parseCsvImport", () => {
  it("round-trips an export, including the session in progress", () => {
    const result = parseCsvImport(`﻿${sessionsToCsv(sessions)}`);
    expect(result).toEqual({ ok: true, sessions });
  });

  it("groups a legacy three-column export into ended sessions by gap", () => {
    const result = parseCsvImport(
      "timestamp,discipline,grade\n" +
        "2026-07-01T10:00:00.000Z,sport,5.10a\n" +
        "2026-07-01T11:00:00.000Z,bouldering,V3\n" +
        "2026-07-02T10:00:00.000Z,bouldering,V5\n",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sessions.map((s) => [s.startedAt.toISOString(), s.endedAt?.toISOString(), s.ascents.length])).toEqual([
      ["2026-07-01T10:00:00.000Z", "2026-07-01T11:00:00.000Z", 2],
      ["2026-07-02T10:00:00.000Z", "2026-07-02T10:00:00.000Z", 1],
    ]);
  });

  it("accepts quoted fields", () => {
    const result = parseCsvImport('timestamp,discipline,grade\r\n"2026-07-01T10:00:00.000Z","sport","5.10a"\r\n');
    expect(result.ok).toBe(true);
  });

  it("rejects an unknown header", () => {
    const result = parseCsvImport("when,what\n1,2\n");
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/Unrecognized header/) });
  });

  it("rejects the whole file on an invalid row, naming its line", () => {
    const result = parseCsvImport(
      "timestamp,discipline,grade\n2026-07-01T10:00:00.000Z,sport,5.10a\n2026-07-01T11:00:00.000Z,bouldering,5.10a\n",
    );
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/^Row 3:/) });
  });

  it("rejects more than one session in progress", () => {
    const result = parseCsvImport(
      HEADER +
        "1,2026-07-01T09:50:00.000Z,,2026-07-01T10:00:00.000Z,sport,5.10a\r\n" +
        "2,2026-08-01T18:00:00.000Z,,2026-08-01T18:30:00.000Z,bouldering,V4\r\n",
    );
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/more than one/) });
  });

  it("rejects an empty file", () => {
    expect(parseCsvImport("").ok).toBe(false);
  });
});
