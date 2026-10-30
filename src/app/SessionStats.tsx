"use client";

import { type ReactNode, useState } from "react";
import { DISCIPLINES, type Discipline, disciplineLabel } from "@/domain/discipline";
import { summarizeSession } from "@/domain/session";
import type { StoredClimb } from "@/repo/climbs";
import { DisciplineTapePicker } from "./DisciplineTapePicker";
import { climbCount } from "./format";
import { OutcomeCounts } from "./OutcomeIcon";
import { Pyramid } from "./stats/PyramidChart";

/**
 * A session's stats for one discipline: how many climbs, the top grade, and
 * the Stats page's grade pyramid over just this session. One discipline at a
 * time because grades only compare within a discipline: the V-scale and YDS
 * can't be ranked against each other, and Sport and Top-rope are different
 * feats even on one scale.
 *
 * The discipline is chosen outside: by the log form's picker on the Log page
 * (see ActiveSession), or by a picker in the card on a past session's page
 * (see PastSessionStats), passed in as `picker`.
 *
 * Renders nothing for a session without climbs.
 */
export function SessionStats({
  climbs,
  discipline,
  picker,
}: {
  climbs: StoredClimb[];
  discipline: Discipline;
  picker?: ReactNode;
}) {
  if (climbs.length === 0) return null;
  const stats = summarizeSession(climbs).disciplines.find((d) => d.discipline === discipline);
  const label = disciplineLabel(discipline);

  return (
    <section aria-labelledby="session-stats" className="card" data-discipline={discipline}>
      <h2 id="session-stats" className="widget-title">
        Stats
      </h2>
      {picker ? <div className="stats-picker">{picker}</div> : null}
      {stats ? (
        <>
          <div className="session-breakdown-row">
            <span className="history-tape" aria-hidden="true" />
            <span className="history-body">
              <span className="history-discipline">{label}</span>
              <span className="history-when">
                {climbCount(stats.count)} · <OutcomeCounts counts={stats.outcomes} />
              </span>
            </span>
            {stats.hardest ? (
              <span className="stats-top">
                <span className="stats-top-label">Top</span>
                <span className="history-grade">{stats.hardest}</span>
              </span>
            ) : null}
          </div>
          <h3 className="stats-subtitle">Pyramid</h3>
          <Pyramid climbs={climbs} window="all" discipline={discipline} />
        </>
      ) : (
        <p className="empty">No {label.toLowerCase()} climbs this session.</p>
      )}
    </section>
  );
}

/**
 * The discipline to open on: that of the latest climb (climbs are newest
 * first), so the view resumes where the climber left off.
 */
export function latestDiscipline(climbs: readonly StoredClimb[]): Discipline {
  return climbs[0]?.discipline ?? DISCIPLINES[0];
}

/** A past session's stats, with its own discipline picker in the card. */
export function PastSessionStats({ climbs }: { climbs: StoredClimb[] }) {
  const [discipline, setDiscipline] = useState(() => latestDiscipline(climbs));
  return (
    <SessionStats
      climbs={climbs}
      discipline={discipline}
      picker={
        <DisciplineTapePicker value={discipline} onChange={setDiscipline} labelledBy="session-stats" />
      }
    />
  );
}
