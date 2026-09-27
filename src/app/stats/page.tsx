import { db } from "@/db/client";
import { listAscents } from "@/repo/ascents";
import { StatsView } from "./StatsView";

// Read fresh each visit so a just-logged ascent shows up in the charts.
export const dynamic = "force-dynamic";

export default function StatsPage() {
  const ascents = listAscents(db);
  return <StatsView ascents={ascents} />;
}
