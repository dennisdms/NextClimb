"use client";

import { useState } from "react";
import type { StoredClimb } from "@/repo/climbs";
import type { StoredSession } from "@/repo/sessions";
import { LogClimbForm } from "./LogClimbForm";
import { SessionStrip, useAutoEnd } from "./SessionControls";
import { SessionSoFar } from "./SessionSoFar";
import { latestDiscipline } from "./SessionStats";

/**
 * The Log page during a session: the log form, then what's done so far — the
 * session's climbs by discipline, its pyramid, and every climb — and last the
 * session strip (End session and its clocks), docked to the bottom of the
 * screen. It is sticky, so it floats over the page until the page is scrolled
 * to its end, where it settles into its own place below the last panel and
 * covers nothing. The
 * form's discipline picker scopes the pyramid, so it always shows the
 * discipline being logged. It opens on the latest climb's discipline, picking
 * up where the climber left off after a reload.
 */
export function ActiveSession({
  session,
  climbs,
  endsAt,
}: {
  session: StoredSession;
  climbs: StoredClimb[];
  endsAt: Date | null;
}) {
  useAutoEnd(endsAt);
  const [discipline, setDiscipline] = useState(() => latestDiscipline(climbs));
  return (
    <>
      <section aria-label="Log a climb" className="card">
        <LogClimbForm discipline={discipline} onDisciplineChange={setDiscipline} />
      </section>
      <SessionSoFar climbs={climbs} discipline={discipline} />
      <div className="session-dock">
        <SessionStrip session={session} climbs={climbs} />
      </div>
    </>
  );
}
