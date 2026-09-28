"use client";

import { disciplineLabel } from "@/domain/discipline";
import { summarizeSession } from "@/domain/session";
import type { StoredSessionWithAscents } from "@/repo/sessions";
import { climbCount, formatSessionSpan, sessionDateFormat } from "./format";
import { useHydrated } from "./useHydrated";

/**
 * The per-discipline "hardest grade" chips of a session: one grade badge in each
 * climbed discipline's tape color, labelled for screen readers.
 */
export function SessionGrades({ session }: { session: StoredSessionWithAscents }) {
  const { disciplines } = summarizeSession(session.ascents);
  if (disciplines.length === 0) return null;
  return (
    <span className="session-grades">
      {disciplines.map((d) => (
        <span
          key={d.discipline}
          className="history-grade"
          data-discipline={d.discipline}
          title={`${disciplineLabel(d.discipline)}: ${climbCount(d.count)}, hardest ${d.hardest}`}
        >
          <span className="visually-hidden">{disciplineLabel(d.discipline)} hardest </span>
          {d.hardest}
        </span>
      ))}
    </span>
  );
}

/**
 * A session at a glance: its date, time span and climb count, plus the hardest
 * grade per discipline. Times are formatted client-side (see useHydrated).
 */
export function SessionSummaryLine({ session }: { session: StoredSessionWithAscents }) {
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
            ? `${formatSessionSpan(session.startedAt, session.endedAt)} · ${climbCount(session.ascents.length)}`
            : " "}
        </span>
      </span>
      <SessionGrades session={session} />
    </span>
  );
}
