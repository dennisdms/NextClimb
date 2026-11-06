import { eq } from "drizzle-orm";
import { preferences } from "@/db/schema";
import { type AutoEndMinutes, DEFAULT_AUTO_END_MINUTES, parseAutoEnd } from "@/domain/session";
import type { Conn } from "./rows";

const AUTO_END = "auto_end_minutes";

export function getAutoEndMinutes(db: Conn): AutoEndMinutes {
  const row = db.select().from(preferences).where(eq(preferences.key, AUTO_END)).get();
  const parsed = parseAutoEnd(row?.value);
  // `null` means "off", so only an unset value takes the default.
  return parsed === undefined ? DEFAULT_AUTO_END_MINUTES : parsed;
}

export function setAutoEndMinutes(db: Conn, minutes: AutoEndMinutes): void {
  const value = minutes === null ? "off" : String(minutes);
  db.insert(preferences)
    .values({ key: AUTO_END, value })
    .onConflictDoUpdate({ target: preferences.key, set: { value } })
    .run();
}
