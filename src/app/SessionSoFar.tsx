"use client";

import { type Discipline, disciplineLabel } from "@/domain/discipline";
import { summarizeSession } from "@/domain/session";
import type { StoredAscent } from "@/repo/ascents";
import { AscentList } from "./AscentList";
import { Pyramid } from "./stats/PyramidChart";

/**
 * The session so far, as one record under the log form: the grade pyramid and
 * the climbs of one discipline — grades only compare within one. That
 * discipline follows the log form's picker, which also carries every
 * discipline's count and top grade.
 */
export function SessionSoFar({ ascents, discipline }: { ascents: StoredAscent[]; discipline: Discipline }) {
  const { total, disciplines } = summarizeSession(ascents);
  const label = disciplineLabel(discipline);
  const picked = disciplines.some((d) => d.discipline === discipline);

  return (
    <section aria-label="Session so far" className="card so-far">
      {picked ? (
        <div className="so-far-section" data-discipline={discipline}>
          <h3 className="stats-subtitle so-far-subtitle">Pyramid</h3>
          <Pyramid ascents={ascents} window="all" discipline={discipline} />
        </div>
      ) : null}
      {/* Always mounted, even with no climbs left: the list holds the
          "Deleted · Undo" row for a climb just removed. */}
      <div className={total > 0 ? "so-far-section" : undefined}>
        {picked ? <h3 className="stats-subtitle so-far-subtitle">Climbs</h3> : null}
        <AscentList
          ascents={ascents}
          discipline={discipline}
          emptyMessage={total > 0 ? `No ${label.toLowerCase()} climbs yet.` : "No climbs yet — log your first one above."}
          timeOnly
        />
      </div>
    </section>
  );
}
