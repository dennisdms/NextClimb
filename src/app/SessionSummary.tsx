"use client";

import { disciplineLabel } from "@/domain/discipline";
import { type DisciplineSummary, summarizeSession } from "@/domain/session";
import type { StoredSessionWithClimbs } from "@/repo/sessions";
import { climbCount, formatSessionSpan, outcomeBreakdown, sessionDateFormat } from "./format";
import { OutcomeCounts } from "./OutcomeIcon";
import { FloatingTip, useTip } from "./Tip";
import { useHydrated } from "./useHydrated";

/**
 * One discipline's share of a session as a tape-coded row: its climbs, their
 * outcomes, and the top grade (when there was an ascent).
 */
export function DisciplineSummaryRow({ summary: d }: { summary: DisciplineSummary }) {
  return (
    <span className="session-breakdown-row" data-discipline={d.discipline}>
      <span className="history-tape" aria-hidden="true" />
      <span className="history-body">
        <span className="history-discipline">{disciplineLabel(d.discipline)}</span>
        <span className="history-when">
          {climbCount(d.count)} · <OutcomeCounts counts={d.outcomes} />
        </span>
      </span>
      {d.hardest ? (
        <span className="stats-top">
          <span className="stats-top-label">Top</span>
          <span className="history-grade">{d.hardest}</span>
        </span>
      ) : null}
    </span>
  );
}

/**
 * The per-discipline "hardest grade" chips of a session: one grade badge in each
 * climbed discipline's tape color, labelled for screen readers. Hovering a chip
 * opens a tip with that discipline's climbs by outcome.
 */
export function SessionGrades({ session }: { session: StoredSessionWithClimbs }) {
  // Only disciplines with an ascent have a hardest grade; attempts never do.
  const disciplines = summarizeSession(session.climbs).disciplines.filter((d) => d.hardest !== null);
  if (disciplines.length === 0) return null;
  return (
    <span className="session-grades">
      {disciplines.map((d) => (
        <SessionGrade key={d.discipline} summary={d} />
      ))}
    </span>
  );
}

/**
 * One discipline's chip. Its tip opens on mouse hover, or on a tap — which then
 * doesn't follow the session link the chip sits in; tapping the rest of the row
 * still does. Screen readers hear the same breakdown as text.
 */
function SessionGrade({ summary: d }: { summary: DisciplineSummary }) {
  const { open, anchorProps } = useTip<HTMLSpanElement>({ tappable: true });
  return (
    <span className="history-grade" data-discipline={d.discipline} {...anchorProps}>
      <span className="visually-hidden">{disciplineLabel(d.discipline)} hardest </span>
      {d.hardest}
      <span className="visually-hidden">
        , {climbCount(d.count)}: {outcomeBreakdown(d.outcomes)}
      </span>
      {open ? (
        <FloatingTip label={`${disciplineLabel(d.discipline)} · ${climbCount(d.count)}`} alignEnd hidden>
          <OutcomeCounts counts={d.outcomes} />
        </FloatingTip>
      ) : null}
    </span>
  );
}

/**
 * A session at a glance: its date, time span and climb count, plus the hardest
 * grade per discipline. Times are formatted client-side (see useHydrated).
 */
export function SessionSummaryLine({ session }: { session: StoredSessionWithClimbs }) {
  const hydrated = useHydrated();
  return (
    <span className="session-line">
      <span className="session-line-text">
        <span className="session-line-date">
          {hydrated ? sessionDateFormat.format(session.startedAt) : " "}
          {session.endedAt === null ? <span className="session-live">In progress</span> : null}
        </span>
        <span className="session-meta">
          {hydrated
            ? `${formatSessionSpan(session.startedAt, session.endedAt)} · ${climbCount(session.climbs.length)}`
            : " "}
        </span>
      </span>
      <SessionGrades session={session} />
    </span>
  );
}
