import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { HistoryList } from "./HistoryList";
import { LogAscentForm } from "./LogAscentForm";

// Always read fresh from the database; this page reflects live data.
export const dynamic = "force-dynamic";

export default function Home() {
  const ascents = listAscents(db);

  return (
    <>
      <section aria-label="Log an ascent" className="card">
        <LogAscentForm />
      </section>

      <section aria-label="History" className="card">
        <div className="history-toolbar">
          <a href="/api/export" className="btn-export" download>
            Export CSV
          </a>
        </div>
        <HistoryList ascents={ascents} />
      </section>
    </>
  );
}
