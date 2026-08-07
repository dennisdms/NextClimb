import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { PyramidChart } from "./PyramidChart";

// Read fresh each visit so a just-logged ascent shows up in the chart.
export const dynamic = "force-dynamic";

export default function PyramidPage() {
  const ascents = listAscents(db);

  return (
    <section aria-label="Grade pyramid" className="card">
      <PyramidChart ascents={ascents} />
    </section>
  );
}
