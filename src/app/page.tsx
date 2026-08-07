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
    <>
      <section aria-label="Log an ascent" className="card">
        <LogAscentForm />
      </section>

      <section aria-label="History" className="card">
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
    </>
  );
}

function HistoryRow({ ascent }: { ascent: StoredAscent }) {
  return (
    <li className="history-row" data-discipline={ascent.discipline}>
      <span className="history-tape" aria-hidden="true" />
      <span className="history-body">
        <span className="history-discipline">
          {disciplineLabel(ascent.discipline)}
        </span>
        <time dateTime={ascent.timestamp.toISOString()} className="history-when">
          {dateFormat.format(ascent.timestamp)}
        </time>
      </span>
      <span className="history-grade">{ascent.grade}</span>
    </li>
  );
}
