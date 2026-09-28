import Link from "next/link";
import { db } from "@/db/client";
import { listSessions } from "@/repo/sessions";
import { SessionSummaryLine } from "../SessionSummary";
import { ImportButton } from "./ImportButton";

// Always read fresh from the database; this page reflects live data.
export const dynamic = "force-dynamic";

/**
 * Every session, the one in progress first and then newest first. Each row
 * opens the session's detail page — or, for the session in progress, the Log
 * page where it is being recorded.
 */
export default function HistoryPage() {
  const sessions = listSessions(db);

  return (
    <section aria-label="History" className="card">
      <div className="history-toolbar">
        <ImportButton sessionCount={sessions.length} />
        <a href="/api/export" className="btn-export" download>
          Export CSV
        </a>
      </div>
      {sessions.length === 0 ? (
        <p className="empty">No sessions yet — start one on the Log tab.</p>
      ) : (
        <ol className="session-list">
          {sessions.map((session) => (
            <li key={session.id}>
              <Link
                href={session.endedAt === null ? "/" : `/history/${session.id}`}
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
  );
}
