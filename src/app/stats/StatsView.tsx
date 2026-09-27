"use client";

import { useState } from "react";
import type { Ascent } from "@/domain/ascent";
import type { TimeWindow } from "@/domain/stats";
import { TimeWindowPicker } from "../charts/controls";
import { MaxGradeChart } from "./MaxGradeChart";
import { PyramidChart } from "./PyramidChart";
import { VolumeChart } from "./VolumeChart";

/**
 * The stats page: the pyramid, max-grade, and volume views stacked as widgets.
 * The time window is chosen once, in its own widget at the top, and applies to
 * every chart below; each chart keeps its own discipline (and bucket-by, where it
 * has one) selection.
 */
export function StatsView({ ascents }: { ascents: Ascent[] }) {
  const [window, setWindow] = useState<TimeWindow>("all");

  return (
    <>
      <section aria-label="Time window" className="card">
        <TimeWindowPicker value={window} onChange={setWindow} />
      </section>
      <section aria-labelledby="widget-pyramid" className="card">
        <h2 id="widget-pyramid" className="widget-title">Pyramid</h2>
        <PyramidChart ascents={ascents} window={window} />
      </section>
      <section aria-labelledby="widget-progress" className="card">
        <h2 id="widget-progress" className="widget-title">Progress</h2>
        <MaxGradeChart ascents={ascents} window={window} />
      </section>
      <section aria-labelledby="widget-volume" className="card">
        <h2 id="widget-volume" className="widget-title">Volume</h2>
        <VolumeChart ascents={ascents} window={window} />
      </section>
    </>
  );
}
