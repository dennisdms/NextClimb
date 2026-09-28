"use client";

import { useState } from "react";
import type { StoredAscent } from "@/repo/ascents";
import type { StoredSession } from "@/repo/sessions";
import { LogAscentForm } from "./LogAscentForm";
import { ActiveSessionBar } from "./SessionControls";
import { latestDiscipline, SessionStats } from "./SessionStats";

/**
 * The Log page during a session: the session bar and log form, then the
 * session's stats. The form's discipline picker drives both, so the stats
 * always show the discipline being logged. It opens on the latest climb's
 * discipline, picking up where the climber left off after a reload.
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
      <section aria-label="Log an ascent" className="card">
        <ActiveSessionBar session={session} climbs={ascents.length} />
        <LogAscentForm discipline={discipline} onDisciplineChange={setDiscipline} />
      </section>
      <SessionStats ascents={ascents} discipline={discipline} />
    </>
  );
}
