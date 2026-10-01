import Link from "next/link";
import { db } from "@/db/client";
import { getActiveSession, getSession, listSessions } from "@/repo/sessions";
import { ActiveSession } from "./ActiveSession";
import { AscentList } from "./AscentList";
import { StartSession } from "./SessionControls";
import { SessionSummaryLine } from "./SessionSummary";

// Always read fresh from the database: whether a session is in progress decides
// what this page shows.
export const dynamic = "force-dynamic";

/**
 * The Log page. With no session in progress it offers only "Start session"
 * (ascents can't be logged outside one); during a session it shows the session
 * bar, the log form, the session's stats for the discipline picked in the
 * form, and its climbs so far.
 */
export default function Home() {
  const active = getActiveSession(db);

  if (!active) {
    const last = listSessions(db).find((s) => s.endedAt !== null);
    return (
      <section aria-labelledby="start-title" className="card">
        <h2 id="start-title" className="session-title">
          Ready to climb?
        </h2>
        <p className="card-hint">Start a session to log your climbs.</p>
        <StartSession />
        {last ? (
          <Link href={`/stats/sessions/${last.id}`} className="last-session">
            <span className="last-session-label">Last session</span>
            <SessionSummaryLine session={last} />
          </Link>
        ) : null}
      </section>
    );
  }

  const session = getSession(db, active.id);
  const ascents = session?.ascents ?? [];

  return (
    <>
      <ActiveSession session={active} ascents={ascents} />
      <section aria-labelledby="session-climbs" className="card">
        <h2 id="session-climbs" className="widget-title">
          This session
        </h2>
        <AscentList ascents={ascents} emptyMessage="No climbs yet — log your first one above." />
      </section>
    </>
  );
}
