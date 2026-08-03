import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { VolumeChart } from "./VolumeChart";

// Read fresh each visit so a just-logged ascent shows up in the chart.
export const dynamic = "force-dynamic";

export default function VolumePage() {
  const ascents = listAscents(db);

  return (
    <section aria-labelledby="volume-heading" className="card">
      <h2 id="volume-heading">Volume over time</h2>
      <p className="card-hint">
        How many climbs you logged each period — how much you&apos;re climbing,
        separate from how hard.
      </p>
      <VolumeChart ascents={ascents} />
    </section>
  );
}
