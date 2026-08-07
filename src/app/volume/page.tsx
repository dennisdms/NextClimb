import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { VolumeChart } from "./VolumeChart";

// Read fresh each visit so a just-logged ascent shows up in the chart.
export const dynamic = "force-dynamic";

export default function VolumePage() {
  const ascents = listAscents(db);

  return (
    <section aria-label="Volume over time" className="card">
      <VolumeChart ascents={ascents} />
    </section>
  );
}
