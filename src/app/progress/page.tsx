import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { MaxGradeChart } from "./MaxGradeChart";

// Read fresh each visit so a just-logged ascent shows up in the chart.
export const dynamic = "force-dynamic";

export default function ProgressPage() {
  const ascents = listAscents(db);

  return (
    <section aria-labelledby="progress-heading" className="card">
      <h2 id="progress-heading">Max grade over time</h2>
      <p className="card-hint">
        Your hardest send each period. A rising line is progress; a flat line is a
        plateau.
      </p>
      <MaxGradeChart ascents={ascents} />
    </section>
  );
}
