import { db } from "@/db/client";
import { getActiveSession, getSession, listSessions } from "@/repo/sessions";
import { ActiveSession } from "./ActiveSession";
import { AscentList } from "./AscentList";
import { IdleLog } from "./IdleLog";

// Always read fresh from the database: whether a session is in progress decides
// what this page shows.
export const dynamic = "force-dynamic";

// Sessions sent along for the month totals: generously more than a month, so
// the client can draw the month boundary in its own timezone.
const RECENT_MS = 40 * 24 * 60 * 60 * 1000;

/**
 * The Log page. With no session in progress it centers "Start session"
 * (ascents can't be logged outside one), framed by the rest since the last
 * session, that session, and this month so far; during a session it shows the
 * session bar, the log form, the session's stats for the discipline picked in
 * the form, and its climbs so far.
 */
export default function Home() {
  const active = getActiveSession(db);

  if (!active) {
    const ended = listSessions(db).filter((s) => s.endedAt !== null);
    const since = Date.now() - RECENT_MS;
    const recent = ended
      .filter((s) => s.startedAt.getTime() >= since)
      .map((s) => ({ startedAt: s.startedAt, endedAt: s.endedAt, climbs: s.ascents.length }));
    return <IdleLog last={ended[0] ?? null} recent={recent} />;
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
