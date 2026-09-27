"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { parseAscentInput } from "@/domain/ascent";
import { createAscent, deleteAscent as deleteAscentRow } from "@/repo/ascents";

export type LogAscentResult = { ok: true } | { ok: false; error: string };
export type DeleteAscentResult = { ok: true } | { ok: false; error: string };

// Every page that derives from the ascent list, so a create/delete keeps all
// of them in sync rather than just the page the action happened to be called from.
const ASCENT_DERIVED_PATHS = ["/", "/history", "/progress", "/pyramid", "/volume"] as const;

function revalidateAscentPages() {
  for (const path of ASCENT_DERIVED_PATHS) {
    revalidatePath(path);
  }
}

/**
 * Server action behind the log form. Validates the submitted fields through the
 * domain layer, persists on success, and revalidates the derived pages so the new
 * ascent shows up atop the history list. Called directly from a submit handler (not as
 * a managed `<form action>`), so the form is never auto-reset — the client keeps
 * its controlled state as the source of truth.
 *
 * Also used to re-insert an ascent when the user undoes a delete: undo has no
 * outcome distinct from logging the same ascent again.
 */
export async function logAscent(formData: FormData): Promise<LogAscentResult> {
  const parsed = parseAscentInput({
    discipline: formData.get("discipline"),
    grade: formData.get("grade"),
    timestamp: formData.get("timestamp"),
  });

  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  createAscent(db, parsed.value);
  revalidateAscentPages();
  return { ok: true };
}

/** Server action behind each history row's delete button. Permanent — the
 * caller is responsible for offering undo before calling this. */
export async function deleteAscent(id: number): Promise<DeleteAscentResult> {
  deleteAscentRow(db, id);
  revalidateAscentPages();
  return { ok: true };
}
