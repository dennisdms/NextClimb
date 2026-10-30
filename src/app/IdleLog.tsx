"use client";

import Link from "next/link";
import { disciplineLabel } from "@/domain/discipline";
import { monthTotals, restDays, type Session, summarizeSession } from "@/domain/session";
import type { StoredSessionWithClimbs } from "@/repo/sessions";
import { climbCount, formatDuration, sessionDateFormat } from "./format";
import { OutcomeCounts } from "./OutcomeIcon";
import { StartSession } from "./SessionControls";
import { useHydrated } from "./useHydrated";

/** A session reduced to what the month totals need. */
export type RecentSession = Session & { climbs: number };

const todayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "long" });
// The last session's date; the year only shows when it isn't this year's.
const recapFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });

function recapDate(date: Date): string {
  return date.getFullYear() === new Date().getFullYear() ? recapFormat.format(date) : sessionDateFormat.format(date);
}

/**
 * The Log page between sessions: Start session at the center of the screen,
 * with today and the rest since the last session above it, and that session
 * and this month's totals below. Everything dated depends on the viewer's
 * timezone, so it fills in client-side (see useHydrated) in boxes already
 * the right height.
 */
export function IdleLog({ last, recent }: { last: StoredSessionWithClimbs | null; recent: RecentSession[] }) {
  const hydrated = useHydrated();
  const now = hydrated ? new Date() : null;

  return (
    <section aria-label="Start a session" className="idle">
      <div className="idle-top">
        <p className="idle-date">{now ? todayFormat.format(now) : " "}</p>
        {last ? <RestSince last={last} now={now} /> : null}
      </div>
      <StartSession />
      <div className="idle-bottom">
        {last ? <LastSession session={last} hydrated={hydrated} /> : null}
        {now ? <ThisMonth recent={recent} now={now} /> : null}
      </div>
    </section>
  );
}

/** "3 days / since your last session" — rest counted in calendar days. */
function RestSince({ last, now }: { last: StoredSessionWithClimbs; now: Date | null }) {
  if (now === null) {
    return (
      <p className="idle-rest" aria-hidden="true">
        <span className="idle-rest-figure">{" "}</span>
        {" "}
      </p>
    );
  }
  const days = restDays(last, now);
  return days === 0 ? (
    <p className="idle-rest">
      <span className="idle-rest-figure">Today</span> was your last session
    </p>
  ) : (
    <p className="idle-rest">
      <span className="idle-rest-figure">{days === 1 ? "1 day" : `${days} days`}</span> since your last session
    </p>
  );
}

/** The last session, one tape-coded row per discipline, linking to its page. */
function LastSession({ session, hydrated }: { session: StoredSessionWithClimbs; hydrated: boolean }) {
  const { disciplines } = summarizeSession(session.climbs);
  return (
    <Link href={`/stats/sessions/${session.id}`} className="idle-recap">
      <span className="idle-label idle-recap-head">
        <span>
          Last session
          <span className="idle-recap-date">{hydrated ? ` · ${recapDate(session.startedAt)}` : null}</span>
        </span>
        <svg className="idle-chevron" viewBox="0 0 8 14" aria-hidden="true">
          <path d="m1.5 1.5 5 5.5-5 5.5" />
        </svg>
      </span>
      {disciplines.map((d) => (
        <span key={d.discipline} className="session-breakdown-row" data-discipline={d.discipline}>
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
      ))}
    </Link>
  );
}

/** This month's sessions, climbs and time on the wall; hidden until there are any. */
function ThisMonth({ recent, now }: { recent: RecentSession[]; now: Date }) {
  const totals = monthTotals(recent, now);
  if (totals.sessions === 0) return null;
  return (
    <section aria-labelledby="idle-month" className="idle-month">
      <h2 id="idle-month" className="idle-label">
        {monthFormat.format(now)}
      </h2>
      <dl className="idle-month-figures">
        <div className="readout">
          <dt>Sessions</dt>
          <dd>{totals.sessions}</dd>
        </div>
        <div className="readout">
          <dt>Climbs</dt>
          <dd>{totals.climbs}</dd>
        </div>
        <div className="readout">
          <dt>On the wall</dt>
          <dd>{formatDuration(totals.durationMs)}</dd>
        </div>
      </dl>
    </section>
  );
}
