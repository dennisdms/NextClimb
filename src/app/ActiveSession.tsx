"use client";

import { useState } from "react";
import type { StoredAscent } from "@/repo/ascents";
import type { StoredSession } from "@/repo/sessions";
import { LogAscentForm } from "./LogAscentForm";
import { SessionStrip } from "./SessionControls";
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
  ascents,
}: {
  session: StoredSession;
  ascents: StoredAscent[];
}) {
  const [discipline, setDiscipline] = useState(() => latestDiscipline(ascents));
  return (
    <>
      <section aria-label="Log an ascent" className="card session-panel">
        <SessionStrip session={session} ascents={ascents} />
        <LogAscentForm discipline={discipline} onDisciplineChange={setDiscipline} />
      </section>
      <SessionSoFar ascents={ascents} discipline={discipline} />
    </>
  );
}
