"use client";

import { useState } from "react";
import type { StoredClimb } from "@/repo/climbs";
import type { StoredSession } from "@/repo/sessions";
import { LogClimbForm } from "./LogClimbForm";
import { SessionStrip, useAutoEnd } from "./SessionControls";
import { SessionSoFar } from "./SessionSoFar";
import { latestDiscipline } from "./SessionStats";

/**
 * The Log page during a session, as two panels: what's next — the session
 * strip (End session and its clocks) heading the log form — and what's done so
 * far: the session's climbs by discipline, its pyramid, and every climb. The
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
      <section aria-label="Log a climb" className="card session-panel">
        <SessionStrip session={session} climbs={climbs} />
        <LogClimbForm discipline={discipline} onDisciplineChange={setDiscipline} />
      </section>
      <SessionSoFar climbs={climbs} discipline={discipline} />
    </>
  );
}
