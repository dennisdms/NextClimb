import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { PyramidChart } from "./PyramidChart";

// Read fresh each visit so a just-logged ascent shows up in the chart.
export const dynamic = "force-dynamic";

export default function PyramidPage() {
  const ascents = listAscents(db);

  return (
    <section aria-labelledby="pyramid-heading" className="card">
      <h2 id="pyramid-heading">Grade pyramid</h2>
      <p className="card-hint">
        Count of ascents at each grade — a broad base of easier sends narrowing
        toward your hardest.
      </p>
      <PyramidChart ascents={ascents} />
    </section>
  );
}
