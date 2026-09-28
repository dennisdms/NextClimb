import { type Ascent, parseAscentInput } from "./ascent";
import { groupIntoSessions, type Session } from "./session";

/** A session together with its ascents — the unit of export and import. */
export type SessionWithAscents = Session & { ascents: Ascent[] };

const CSV_HEADER = "session,session_start,session_end,timestamp,discipline,grade";
// The pre-sessions export format (ADR-0001), still accepted on import.
const LEGACY_HEADER = "timestamp,discipline,grade";

/**
 * Serialize sessions to CSV, one row per ascent, in whatever order they're
 * given (callers decide ordering — this only formats). Each row repeats its
 * session's bounds; `session` is a 1-based sequence number that groups rows
 * back into sessions on import. `session_end` is empty for an active session.
 * Timestamps are ISO 8601 for an unambiguous, round-trippable export. A session
 * without ascents has no rows, so it is not exported.
 */
export function sessionsToCsv(sessions: readonly SessionWithAscents[]): string {
  const rows = sessions.flatMap((session, index) =>
    session.ascents.map((ascent) =>
      [
        String(index + 1),
        session.startedAt.toISOString(),
        session.endedAt?.toISOString() ?? "",
        ascent.timestamp.toISOString(),
        ascent.discipline,
        ascent.grade,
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
  | { ok: true; sessions: SessionWithAscents[] }
  | { ok: false; error: string };

/**
 * Parse an exported CSV back into sessions, validating every row. Accepts the
 * current format and the legacy `timestamp,discipline,grade` one; legacy
 * ascents are grouped into ended sessions by `groupIntoSessions`, the same rule
 * the sessions migration used. Fails on the first invalid row, so an import is
 * all-or-nothing. Sessions come back oldest-first.
 */
export function parseCsvImport(text: string): ImportResult {
  const records = parseCsv(text.replace(/^﻿/, "")).filter(
    (record) => !(record.length === 1 && record[0].trim() === ""),
  );
  if (records.length === 0) {
    return { ok: false, error: "The file is empty." };
  }

  const header = records[0].map((field) => field.trim().toLowerCase()).join(",");
  const body = records.slice(1);
  if (header === LEGACY_HEADER) return parseLegacy(body);
  if (header === CSV_HEADER) return parseCurrent(body);
  return {
    ok: false,
    error: `Unrecognized header. Expected "${CSV_HEADER}" (or the older "${LEGACY_HEADER}").`,
  };
}

/** Line number of a body record in the file, for error messages (header is line 1). */
const lineOf = (index: number) => index + 2;

function parseAscent(fields: string[], index: number) {
  const [timestamp, discipline, grade] = fields;
  const parsed = parseAscentInput({ timestamp, discipline, grade });
  return parsed.ok
    ? parsed
    : { ok: false as const, error: `Row ${lineOf(index)}: ${parsed.error}` };
}

function parseLegacy(body: string[][]): ImportResult {
  const ascents: Ascent[] = [];
  for (const [index, record] of body.entries()) {
    if (record.length !== 3) {
      return { ok: false, error: `Row ${lineOf(index)}: expected 3 fields, found ${record.length}.` };
    }
    const parsed = parseAscent(record, index);
    if (!parsed.ok) return parsed;
    ascents.push(parsed.value);
  }
  const sessions = groupIntoSessions(ascents).map((group) => ({
    startedAt: group[0].timestamp,
    endedAt: group[group.length - 1].timestamp,
    ascents: group,
  }));
  return { ok: true, sessions };
}

function parseCurrent(body: string[][]): ImportResult {
  const byKey = new Map<string, SessionWithAscents>();
  for (const [index, record] of body.entries()) {
    if (record.length !== 6) {
      return { ok: false, error: `Row ${lineOf(index)}: expected 6 fields, found ${record.length}.` };
    }
    const [key, start, end, ...ascentFields] = record;
    const parsed = parseAscent(ascentFields, index);
    if (!parsed.ok) return parsed;

    let session = byKey.get(key);
    if (session === undefined) {
      const startedAt = new Date(start);
      const endedAt = end.trim() === "" ? null : new Date(end);
      if (Number.isNaN(startedAt.getTime()) || (endedAt && Number.isNaN(endedAt.getTime()))) {
        return { ok: false, error: `Row ${lineOf(index)}: invalid session start or end.` };
      }
      session = { startedAt, endedAt, ascents: [] };
      byKey.set(key, session);
    }
    session.ascents.push(parsed.value);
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
