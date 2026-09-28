"use client";

import { type ReactNode, useState } from "react";
import { DISCIPLINES, type Discipline, disciplineLabel } from "@/domain/discipline";
import { summarizeSession } from "@/domain/session";
import type { StoredAscent } from "@/repo/ascents";
import { DisciplineTapePicker } from "./DisciplineTapePicker";
import { climbCount } from "./format";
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
  ascents,
  discipline,
  picker,
}: {
  ascents: StoredAscent[];
  discipline: Discipline;
  picker?: ReactNode;
}) {
  if (ascents.length === 0) return null;
  const stats = summarizeSession(ascents).disciplines.find((d) => d.discipline === discipline);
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
              <span className="history-when">{climbCount(stats.count)}</span>
            </span>
            <span className="stats-top">
              <span className="stats-top-label">Top</span>
              <span className="history-grade">{stats.hardest}</span>
            </span>
          </div>
          <h3 className="stats-subtitle">Pyramid</h3>
          <Pyramid ascents={ascents} window="all" discipline={discipline} />
        </>
      ) : (
        <p className="empty">No {label.toLowerCase()} climbs this session.</p>
      )}
    </section>
  );
}

/**
 * The discipline to open on: that of the latest climb (ascents are newest
 * first), so the view resumes where the climber left off.
 */
export function latestDiscipline(ascents: readonly StoredAscent[]): Discipline {
  return ascents[0]?.discipline ?? DISCIPLINES[0];
}

/** A past session's stats, with its own discipline picker in the card. */
export function PastSessionStats({ ascents }: { ascents: StoredAscent[] }) {
  const [discipline, setDiscipline] = useState(() => latestDiscipline(ascents));
  return (
    <SessionStats
      ascents={ascents}
      discipline={discipline}
      picker={
        <DisciplineTapePicker value={discipline} onChange={setDiscipline} labelledBy="session-stats" />
      }
    />
  );
}
