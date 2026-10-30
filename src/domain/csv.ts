import { type Climb, parseClimbInput } from "./climb";
import type { Session } from "./session";

/** A session together with its climbs — the unit of export and import. */
export type SessionWithClimbs = Session & { climbs: Climb[] };

const CSV_HEADER = "session,session_start,session_end,timestamp,discipline,grade,outcome";
const FIELD_COUNT = CSV_HEADER.split(",").length;

/**
 * Serialize sessions to CSV, one row per climb, in whatever order they're
 * given (callers decide ordering — this only formats). Each row repeats its
 * session's bounds; `session` is a 1-based sequence number that groups rows
 * back into sessions on import. `session_end` is empty for an active session.
 * Timestamps are ISO 8601 for an unambiguous, round-trippable export. A session
 * without climbs has no rows, so it is not exported.
 */
export function sessionsToCsv(sessions: readonly SessionWithClimbs[]): string {
  const rows = sessions.flatMap((session, index) =>
    session.climbs.map((climb) =>
      [
        String(index + 1),
        session.startedAt.toISOString(),
        session.endedAt?.toISOString() ?? "",
        climb.timestamp.toISOString(),
        climb.discipline,
        climb.grade,
        climb.outcome,
      ]
        .map(csvField)
        .join(","),
    ),
  );
  return [CSV_HEADER, ...rows].map((line) => `${line}\r\n`).join("");
}

/** Quote a field only if it needs it (RFC 4180). */
function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export type ImportResult =
  | { ok: true; sessions: SessionWithClimbs[] }
  | { ok: false; error: string };

/**
 * Parse an exported CSV back into sessions, validating every row. Only the
 * current export format is accepted; an older export needs its header and an
 * `outcome` column brought up to date by hand first (ADR-0006). Fails on the
 * first invalid row, so an import is all-or-nothing. Sessions come back
 * oldest-first.
 */
export function parseCsvImport(text: string): ImportResult {
  const records = parseCsv(text.replace(/^﻿/, "")).filter(
    (record) => !(record.length === 1 && record[0].trim() === ""),
  );
  if (records.length === 0) {
    return { ok: false, error: "The file is empty." };
  }

  const header = records[0].map((field) => field.trim().toLowerCase()).join(",");
  if (header !== CSV_HEADER) {
    return { ok: false, error: `Unrecognized header. Expected "${CSV_HEADER}".` };
  }

  const byKey = new Map<string, SessionWithClimbs>();
  for (const [index, record] of records.slice(1).entries()) {
    // Line number in the file, for error messages (the header is line 1).
    const line = index + 2;
    if (record.length !== FIELD_COUNT) {
      return { ok: false, error: `Row ${line}: expected ${FIELD_COUNT} fields, found ${record.length}.` };
    }
    const [key, start, end, timestamp, discipline, grade, outcome] = record;
    const parsed = parseClimbInput({ timestamp, discipline, grade, outcome });
    if (!parsed.ok) return { ok: false, error: `Row ${line}: ${parsed.error}` };

    let session = byKey.get(key);
    if (session === undefined) {
      const startedAt = new Date(start);
      const endedAt = end.trim() === "" ? null : new Date(end);
      if (Number.isNaN(startedAt.getTime()) || (endedAt && Number.isNaN(endedAt.getTime()))) {
        return { ok: false, error: `Row ${line}: invalid session start or end.` };
      }
      session = { startedAt, endedAt, climbs: [] };
      byKey.set(key, session);
    }
    session.climbs.push(parsed.value);
  }

  const sessions = [...byKey.values()].sort(
    (a, b) => a.startedAt.getTime() - b.startedAt.getTime(),
  );
  if (sessions.filter((s) => s.endedAt === null).length > 1) {
    return { ok: false, error: "The file has more than one session in progress." };
  }
  return { ok: true, sessions };
}

/** Minimal RFC 4180 parser: quoted fields, escaped quotes, CRLF or LF rows. */
function parseCsv(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      record.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field !== "" || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records;
}
