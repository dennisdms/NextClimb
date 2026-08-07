import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { MaxGradeChart } from "./MaxGradeChart";

// Read fresh each visit so a just-logged ascent shows up in the chart.
export const dynamic = "force-dynamic";

export default function ProgressPage() {
  const ascents = listAscents(db);

  return (
    <section aria-label="Max grade over time" className="card">
      <MaxGradeChart ascents={ascents} />
    </section>
  );
}
