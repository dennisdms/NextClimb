"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { parseAscentInput } from "@/domain/ascent";
import { createAscent } from "@/repo/ascents";

export type LogAscentResult = { ok: true } | { ok: false; error: string };

/**
 * Server action behind the log form. Validates the submitted fields through the
 * domain layer, persists on success, and revalidates the page so the new ascent
 * shows up atop the history list. Called directly from a submit handler (not as
 * a managed `<form action>`), so the form is never auto-reset — the client keeps
 * its controlled state as the source of truth.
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
  revalidatePath("/");
  return { ok: true };
}
