"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { Ascent } from "@/domain/ascent";
import { DISCIPLINES, type Discipline } from "@/domain/discipline";
import { gradePyramid, type TimeWindow, withinWindow } from "@/domain/stats";
import { ChartFrame } from "../charts/ChartFrame";
import { DisciplinePicker, TimeWindowPicker } from "../charts/controls";
import { axisTick, chartColors, disciplineColor, tooltipStyle } from "../charts/theme";

/**
 * Grade pyramid (ticket 02): how many ascents at each grade, for one discipline
 * over a chosen window. All aggregation is the pure `gradePyramid` reduction
 * (ADR-0003); this component only holds the two filter selections and renders.
 */
export function PyramidChart({ ascents }: { ascents: Ascent[] }) {
  const [discipline, setDiscipline] = useState<Discipline>(DISCIPLINES[0]);
  const [window, setWindow] = useState<TimeWindow>("all");

  const bars = useMemo(
    () => gradePyramid(withinWindow(ascents, window), discipline),
    [ascents, window, discipline],
  );

  return (
    <>
      <div className="controls">
        <TimeWindowPicker value={window} onChange={setWindow} />
        <div className="controls-row">
          <DisciplinePicker value={discipline} onChange={setDiscipline} />
        </div>
      </div>
      <ChartFrame
        isEmpty={bars.length === 0}
        emptyMessage="No ascents in this discipline and window yet."
      >
        <BarChart data={bars} margin={{ top: 8, right: 8, bottom: 8, left: -16 }}>
          <CartesianGrid stroke={chartColors.grid} vertical={false} />
          <XAxis dataKey="grade" tick={axisTick} stroke={chartColors.grid} />
          <YAxis allowDecimals={false} tick={axisTick} stroke={chartColors.grid} />
          <Tooltip {...tooltipStyle} />
          <Bar
            dataKey="count"
            name="Ascents"
            fill={disciplineColor(discipline)}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartFrame>
    </>
  );
}
