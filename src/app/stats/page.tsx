import Link from "next/link";
import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { listSessions } from "@/repo/sessions";
import { SessionSummaryLine } from "../SessionSummary";
import { StatsView } from "./StatsView";

// Read fresh each visit so a just-logged ascent shows up in the charts.
export const dynamic = "force-dynamic";

/**
 * The charts, then every session beneath them: the one in progress first and
 * then newest first. Each row opens the session's detail page — or, for the
 * session in progress, the Log page where it is being recorded.
 */
export default function StatsPage() {
  const ascents = listAscents(db);
  const sessions = listSessions(db);

  return (
    <>
      <StatsView ascents={ascents} />
      <section aria-labelledby="widget-history" className="card">
        <h2 id="widget-history" className="widget-title">History</h2>
        {sessions.length === 0 ? (
          <p className="empty">No sessions yet — start one on the Log tab.</p>
        ) : (
          <ol className="session-list">
            {sessions.map((session) => (
              <li key={session.id}>
                <Link
                  href={session.endedAt === null ? "/" : `/stats/sessions/${session.id}`}
                  className="session-link"
                >
                  <SessionSummaryLine session={session} />
                  <span className="session-chevron" aria-hidden="true">
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
