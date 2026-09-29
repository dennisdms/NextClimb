"use client";

import { useState } from "react";
import type { StoredAscent } from "@/repo/ascents";
import type { StoredSession } from "@/repo/sessions";
import { LogAscentForm } from "./LogAscentForm";
import { SessionStrip } from "./SessionControls";
import { latestDiscipline, SessionStats } from "./SessionStats";

/**
 * The Log page during a session: the session strip (End session and its
 * clocks), the log form, then the session's stats. The form's discipline picker
 * drives the stats, so they always show the discipline being logged. It opens
 * on the latest climb's discipline, picking up where the climber left off
 * after a reload.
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
      <SessionStrip session={session} ascents={ascents} />
      <section aria-label="Log an ascent" className="card">
        <LogAscentForm discipline={discipline} onDisciplineChange={setDiscipline} />
      </section>
      <SessionStats ascents={ascents} discipline={discipline} />
    </>
  );
}
