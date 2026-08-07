"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { Ascent } from "@/domain/ascent";
import {
  DISCIPLINES,
  type Discipline,
  disciplineLabel,
} from "@/domain/discipline";
import { type Period } from "@/domain/period";
import { type TimeWindow, volumePerPeriod, withinWindow } from "@/domain/stats";
import { ChartFrame } from "../charts/ChartFrame";
import { DisciplineFilter, PeriodToggle, TimeWindowPicker } from "../charts/controls";
import { axisTick, chartColors, disciplineColor, tooltipStyle } from "../charts/theme";

/**
 * Volume-over-time (ticket 04): how many ascents per period, regardless of grade.
 * Buckets via the same `Period` and pure reduction as the max-grade view, so the
 * two read consistently. Disciplines can be included/excluded; each shows as its
 * own coded band, and the bars stack to the combined total for the period.
 */
export function VolumeChart({ ascents }: { ascents: Ascent[] }) {
  const [disciplines, setDisciplines] = useState<Discipline[]>([...DISCIPLINES]);
  const [window, setWindow] = useState<TimeWindow>("all");
  const [period, setPeriod] = useState<Period>("month");

  const points = useMemo(
    () => volumePerPeriod(withinWindow(ascents, window), disciplines, period),
    [ascents, window, disciplines, period],
  );

  // Stack in canonical discipline order so a color always sits in the same place
  // regardless of toggle order; the top-most band carries the bar's rounded cap.
  const shown = DISCIPLINES.filter((d) => disciplines.includes(d));

  return (
    <>
      <div className="controls">
        <TimeWindowPicker value={window} onChange={setWindow} />
        <div className="controls-row">
          <DisciplineFilter selected={disciplines} onChange={setDisciplines} />
          <PeriodToggle value={period} onChange={setPeriod} />
        </div>
      </div>
      <ChartFrame
        isEmpty={points.length === 0}
        emptyMessage="No ascents in the selected disciplines and window yet."
      >
        <BarChart data={points} margin={{ top: 8, right: 8, bottom: 8, left: -16 }}>
          <CartesianGrid stroke={chartColors.grid} vertical={false} />
          <XAxis dataKey="label" tick={axisTick} stroke={chartColors.grid} />
          <YAxis allowDecimals={false} tick={axisTick} stroke={chartColors.grid} />
          <Tooltip {...tooltipStyle} />
          {shown.map((discipline, i) => (
            <Bar
              key={discipline}
              dataKey={discipline}
              name={disciplineLabel(discipline)}
              stackId="volume"
              fill={disciplineColor(discipline)}
              radius={i === shown.length - 1 ? [4, 4, 0, 0] : undefined}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartFrame>
    </>
  );
}
