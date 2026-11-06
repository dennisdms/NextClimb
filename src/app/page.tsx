import { db } from "@/db/client";
import { autoEndIdleSession, getSession, listSessions } from "@/repo/sessions";
import { getAutoEndMinutes } from "@/repo/preferences";
import { ActiveSession } from "./ActiveSession";
import { IdleLog } from "./IdleLog";

// Always read fresh from the database: whether a session is in progress decides
// what this page shows.
export const dynamic = "force-dynamic";

// Sessions sent along for the month totals: generously more than a month, so
// the client can draw the month boundary in its own timezone.
const RECENT_MS = 40 * 24 * 60 * 60 * 1000;

/**
 * The Log page. With no session in progress it centers "Start session"
 * (climbs can't be logged outside one), framed by the rest since the last
 * session, that session, and this month so far; during a session it shows the
 * log form under the session's clocks, then the session so far.
 */
export default function Home() {
  const check = autoEndIdleSession(db, new Date(), getAutoEndMinutes(db));

  if (check.status !== "active") {
    const ended = listSessions(db).filter((s) => s.endedAt !== null);
    const since = Date.now() - RECENT_MS;
    const recent = ended
      .filter((s) => s.startedAt.getTime() >= since)
      .map((s) => ({ startedAt: s.startedAt, endedAt: s.endedAt, climbs: s.climbs.length }));
    return <IdleLog last={ended[0] ?? null} recent={recent} />;
  }

  const { session: active, endsAt } = check;
  const session = getSession(db, active.id);
  const climbs = session?.climbs ?? [];

  return <ActiveSession session={active} climbs={climbs} endsAt={endsAt} />;
}
