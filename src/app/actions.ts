"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { parseClimbInput } from "@/domain/climb";
import { parseCsvImport } from "@/domain/csv";
import { parseAutoEnd, type Session } from "@/domain/session";
import {
  createClimb,
  deleteClimb as deleteClimbRow,
  restoreClimb as restoreClimbRow,
  type StoredClimb,
} from "@/repo/climbs";
import {
  autoEndIdleSession,
  deleteSession as deleteSessionRow,
  endSession as endSessionRow,
  replaceAllSessions,
  startSession as startSessionRow,
} from "@/repo/sessions";
import { getAutoEndMinutes, setAutoEndMinutes } from "@/repo/preferences";

export type ActionResult = { ok: true } | { ok: false; error: string };
export type LogClimbResult = ActionResult;
export type DeleteClimbResult =
  | { ok: true; session: Session | null }
  | { ok: false; error: string };
export type ImportResult = { ok: true; sessions: number; climbs: number } | { ok: false; error: string };

/**
 * Every page that derives from sessions or climbs, so a write keeps all of them
 * in sync rather than just the page the action happened to be called from. The
 * "layout" revalidation of /stats covers every /stats/sessions/[id] detail page.
 */
function revalidateClimbPages() {
  revalidatePath("/");
  revalidatePath("/stats", "layout");
  revalidatePath("/settings");
}

/** Start a session now (or keep the one already in progress). */
export async function startSession(): Promise<ActionResult> {
  startSessionRow(db, new Date());
  revalidateClimbPages();
  return { ok: true };
}

/** End a session at its last climb; an empty session is discarded. */
export async function endSession(id: number): Promise<ActionResult> {
  endSessionRow(db, id);
  revalidateClimbPages();
  return { ok: true };
}

/** Permanently delete a session and all of its climbs. */
export async function deleteSession(id: number): Promise<ActionResult> {
  deleteSessionRow(db, id);
  revalidateClimbPages();
  return { ok: true };
}

/**
 * Server action behind the log form. Validates the submitted fields through the
 * domain layer and persists the climb into the session in progress — which is
 * looked up here rather than trusted from the client. Called directly from a
 * submit handler (not as a managed `<form action>`), so the form is never
 * auto-reset — the client keeps its controlled state as the source of truth.
 */
export async function logClimb(formData: FormData): Promise<LogClimbResult> {
  // A stale page may still show a session that has since gone idle.
  const check = autoEndIdleSession(db, new Date(), getAutoEndMinutes(db));
  if (check.status !== "active") {
    revalidateClimbPages();
    return {
      ok: false,
      error:
        check.status === "ended"
          ? "Your session ended after sitting idle. Start a new one to keep logging."
          : "Start a session first.",
    };
  }
  const { session } = check;

  const parsed = parseClimbInput({
    discipline: formData.get("discipline"),
    grade: formData.get("grade"),
    timestamp: formData.get("timestamp"),
    outcome: formData.get("outcome"),
  });

  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  createClimb(db, session.id, parsed.value);
  revalidateClimbPages();
  return { ok: true };
}

/**
 * Server action behind each climb row's delete button. Permanent — the caller
 * offers undo by passing the returned session snapshot to `restoreClimb`.
 */
export async function deleteClimb(id: number): Promise<DeleteClimbResult> {
  const session = deleteClimbRow(db, id);
  revalidateClimbPages();
  return { ok: true, session };
}

/** Undo a delete: reinsert the climb (and its session, if that went too). */
export async function restoreClimb(climb: StoredClimb, session: Session): Promise<ActionResult> {
  // Re-validate: the arguments come from the client.
  const parsed = parseClimbInput(climb);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const validSession =
    session.startedAt instanceof Date &&
    (session.endedAt === null || session.endedAt instanceof Date);
  if (!Number.isInteger(climb.id) || !Number.isInteger(climb.sessionId) || !validSession) {
    return { ok: false, error: "Couldn't restore that climb." };
  }
  restoreClimbRow(
    db,
    { ...parsed.value, id: climb.id, sessionId: climb.sessionId },
    { startedAt: session.startedAt, endedAt: session.endedAt },
  );
  revalidateClimbPages();
  return { ok: true };
}

/** Save the auto-end preference (ADR-0007). */
export async function setAutoEnd(value: string): Promise<ActionResult> {
  const minutes = parseAutoEnd(value);
  if (minutes === undefined) return { ok: false, error: "Choose one of the listed times." };
  setAutoEndMinutes(db, minutes);
  revalidateClimbPages();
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
  revalidateClimbPages();
  return {
    ok: true,
    sessions: parsed.sessions.length,
    climbs: parsed.sessions.reduce((n, s) => n + s.climbs.length, 0),
  };
}
