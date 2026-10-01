"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { parseAscentInput } from "@/domain/ascent";
import { parseCsvImport } from "@/domain/csv";
import type { Session } from "@/domain/session";
import {
  createAscent,
  deleteAscent as deleteAscentRow,
  restoreAscent as restoreAscentRow,
  type StoredAscent,
} from "@/repo/ascents";
import {
  deleteSession as deleteSessionRow,
  endSession as endSessionRow,
  getActiveSession,
  replaceAllSessions,
  startSession as startSessionRow,
} from "@/repo/sessions";

export type ActionResult = { ok: true } | { ok: false; error: string };
export type LogAscentResult = ActionResult;
export type DeleteAscentResult =
  | { ok: true; session: Session | null }
  | { ok: false; error: string };
export type ImportResult = { ok: true; sessions: number; ascents: number } | { ok: false; error: string };

/**
 * Every page that derives from sessions or ascents, so a write keeps all of them
 * in sync rather than just the page the action happened to be called from. The
 * "layout" revalidation of /stats covers every /stats/sessions/[id] detail page.
 */
function revalidateAscentPages() {
  revalidatePath("/");
  revalidatePath("/stats", "layout");
  revalidatePath("/settings");
}

/** Start a session now (or keep the one already in progress). */
export async function startSession(): Promise<ActionResult> {
  startSessionRow(db, new Date());
  revalidateAscentPages();
  return { ok: true };
}

/** End a session at its last ascent; an empty session is discarded. */
export async function endSession(id: number): Promise<ActionResult> {
  endSessionRow(db, id);
  revalidateAscentPages();
  return { ok: true };
}

/** Permanently delete a session and all of its ascents. */
export async function deleteSession(id: number): Promise<ActionResult> {
  deleteSessionRow(db, id);
  revalidateAscentPages();
  return { ok: true };
}

/**
 * Server action behind the log form. Validates the submitted fields through the
 * domain layer and persists the ascent into the session in progress — which is
 * looked up here rather than trusted from the client. Called directly from a
 * submit handler (not as a managed `<form action>`), so the form is never
 * auto-reset — the client keeps its controlled state as the source of truth.
 */
export async function logAscent(formData: FormData): Promise<LogAscentResult> {
  const session = getActiveSession(db);
  if (!session) {
    return { ok: false, error: "Start a session first." };
  }

  const parsed = parseAscentInput({
    discipline: formData.get("discipline"),
    grade: formData.get("grade"),
    timestamp: formData.get("timestamp"),
  });

  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  createAscent(db, session.id, parsed.value);
  revalidateAscentPages();
  return { ok: true };
}

/**
 * Server action behind each climb row's delete button. Permanent — the caller
 * offers undo by passing the returned session snapshot to `restoreAscent`.
 */
export async function deleteAscent(id: number): Promise<DeleteAscentResult> {
  const session = deleteAscentRow(db, id);
  revalidateAscentPages();
  return { ok: true, session };
}

/** Undo a delete: reinsert the ascent (and its session, if that went too). */
export async function restoreAscent(ascent: StoredAscent, session: Session): Promise<ActionResult> {
  // Re-validate: the arguments come from the client.
  const parsed = parseAscentInput(ascent);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const validSession =
    session.startedAt instanceof Date &&
    (session.endedAt === null || session.endedAt instanceof Date);
  if (!Number.isInteger(ascent.id) || !Number.isInteger(ascent.sessionId) || !validSession) {
    return { ok: false, error: "Couldn't restore that climb." };
  }
  restoreAscentRow(
    db,
    { ...parsed.value, id: ascent.id, sessionId: ascent.sessionId },
    { startedAt: session.startedAt, endedAt: session.endedAt },
  );
  revalidateAscentPages();
  return { ok: true };
}

/**
 * Replace all data with the contents of an exported CSV (the `file` field).
 * All-or-nothing: an invalid file leaves the existing data untouched.
 */
export async function importCsv(formData: FormData): Promise<ImportResult> {
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { ok: false, error: "Choose a CSV file to import." };
  }
  const parsed = parseCsvImport(await file.text());
  if (!parsed.ok) return parsed;

  replaceAllSessions(db, parsed.sessions);
  revalidateAscentPages();
  return {
    ok: true,
    sessions: parsed.sessions.length,
    ascents: parsed.sessions.reduce((n, s) => n + s.ascents.length, 0),
  };
}
