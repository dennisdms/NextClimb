"use client";

import Link from "next/link";
import { disciplineLabel } from "@/domain/discipline";
import { climbPace, summarizeSession } from "@/domain/session";
import type { StoredSessionWithClimbs } from "@/repo/sessions";
import { formatDuration, formatElapsed, formatSessionSpan, sessionDateFormat } from "./format";
import { SessionTimeline } from "./SessionTimeline";
import { DisciplineSummaryRow } from "./SessionSummary";
import { Pyramid } from "./stats/PyramidChart";
import { useHydrated } from "./useHydrated";

/**
 * The Log page just after ending a session: the session at a glance, before
 * the page goes back to Start session. Its totals first — the strip's clocks,
 * now final — then one card per discipline climbed with its breakdown, its arc
 * through the session and its pyramid, all at once rather than picked between
 * as during the session. Done returns to the Log page; the session itself
 * stays on the Stats page.
 */
export function SessionDone({ session }: { session: StoredSessionWithClimbs }) {
  const hydrated = useHydrated();
  const { total, disciplines } = summarizeSession(session.climbs);
  const { averageGapMs } = climbPace(session.climbs);
  const durationMs = (session.endedAt ?? session.startedAt).getTime() - session.startedAt.getTime();

  return (
    <>
      <section aria-labelledby="done-heading" className="done">
        <div className="done-heading">
          <p className="idle-label">Session done</p>
          <h2 id="done-heading" className="done-title">
            {hydrated ? sessionDateFormat.format(session.startedAt) : "Session"}
          </h2>
          <p className="session-meta">{hydrated ? formatSessionSpan(session.startedAt, session.endedAt) : " "}</p>
        </div>
        <dl className="done-figures">
          <div className="readout">
            <dt>Climbs</dt>
            <dd>{total}</dd>
          </div>
          <div className="readout">
            <dt>On the wall</dt>
            <dd>{formatDuration(durationMs)}</dd>
          </div>
          <div className="readout">
            <dt>Avg rest</dt>
            <dd>{averageGapMs === null ? <span className="readout-none">—</span> : formatElapsed(averageGapMs)}</dd>
          </div>
        </dl>
      </section>
      {disciplines.map((d) => (
        <section
          key={d.discipline}
          aria-label={disciplineLabel(d.discipline)}
          className="card done-discipline"
          data-discipline={d.discipline}
        >
          <DisciplineSummaryRow summary={d} />
          <h3 className="stats-subtitle">Timeline</h3>
          <div className="done-timeline">
            <SessionTimeline climbs={session.climbs} discipline={d.discipline} />
          </div>
          <h3 className="stats-subtitle">Pyramid</h3>
          <Pyramid climbs={session.climbs} window="all" discipline={d.discipline} />
        </section>
      ))}
      <div className="done-actions">
        <Link href="/" replace className="btn-chalk">
          Done
        </Link>
        <Link href={`/stats/sessions/${session.id}`} className="done-details">
          View in Stats
        </Link>
      </div>
    </>
  );
}
