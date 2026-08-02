"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { parseAscentInput } from "@/domain/ascent";
import { createAscent } from "@/repo/ascents";

export type LogAscentState = { error?: string; savedAt?: number };

/**
 * Server action behind the log form. Validates the submitted fields through the
 * domain layer, persists on success, and revalidates the page so the new ascent
 * shows up atop the history list.
 */
export async function logAscent(
  _prev: LogAscentState,
  formData: FormData,
): Promise<LogAscentState> {
  const parsed = parseAscentInput({
    discipline: formData.get("discipline"),
    grade: formData.get("grade"),
    timestamp: formData.get("timestamp"),
  });

  if (!parsed.ok) {
    return { error: parsed.error };
  }

  createAscent(db, parsed.value);
  revalidatePath("/");
  return { savedAt: Date.now() };
}
