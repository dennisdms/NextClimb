import { db } from "@/db/client";
import { disciplineLabel } from "@/domain/discipline";
import { listAscents, type StoredAscent } from "@/repo/ascents";
import { LogAscentForm } from "./LogAscentForm";

// Always read fresh from the database; this page reflects live data.
export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function Home() {
  const ascents = listAscents(db);

  return (
    <main className="page">
      <header className="page-header">
        <h1>Rockclimbing Tracker</h1>
        <p className="subtitle">Log your ascents and watch your progress.</p>
      </header>

      <section aria-labelledby="log-heading" className="card">
        <h2 id="log-heading">Log an ascent</h2>
        <LogAscentForm />
      </section>

      <section aria-labelledby="history-heading" className="card">
        <h2 id="history-heading">History</h2>
        {ascents.length === 0 ? (
          <p className="empty">No ascents yet — log your first one above.</p>
        ) : (
          <ol className="history">
            {ascents.map((ascent) => (
              <HistoryRow key={ascent.id} ascent={ascent} />
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

function HistoryRow({ ascent }: { ascent: StoredAscent }) {
  return (
    <li className="history-row">
      <time dateTime={ascent.timestamp.toISOString()} className="history-when">
        {dateFormat.format(ascent.timestamp)}
      </time>
      <span className="history-discipline">
        {disciplineLabel(ascent.discipline)}
      </span>
      <span className="history-grade">{ascent.grade}</span>
    </li>
  );
}
