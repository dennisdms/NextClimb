"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { Ascent } from "@/domain/ascent";
import { DISCIPLINES, type Discipline } from "@/domain/discipline";
import { type Period } from "@/domain/period";
import { volumePerPeriod } from "@/domain/stats";
import { ChartFrame } from "../charts/ChartFrame";
import { DisciplineFilter, PeriodToggle } from "../charts/controls";
import { axisTick, chartColors, tooltipStyle } from "../charts/theme";

/**
 * Volume-over-time (ticket 04): how many ascents per period, regardless of grade.
 * Buckets via the same `Period` and pure reduction as the max-grade view, so the
 * two read consistently. Disciplines can be included/excluded; the count spans
 * whichever are selected.
 */
export function VolumeChart({ ascents }: { ascents: Ascent[] }) {
  const [disciplines, setDisciplines] = useState<Discipline[]>([...DISCIPLINES]);
  const [period, setPeriod] = useState<Period>("month");

  const points = useMemo(
    () => volumePerPeriod(ascents, disciplines, period),
    [ascents, disciplines, period],
  );

  return (
    <>
      <div className="controls">
        <DisciplineFilter selected={disciplines} onChange={setDisciplines} />
        <PeriodToggle value={period} onChange={setPeriod} />
      </div>
      <ChartFrame
        isEmpty={points.length === 0}
        emptyMessage="No ascents in the selected disciplines yet."
      >
        <BarChart data={points} margin={{ top: 8, right: 8, bottom: 8, left: -16 }}>
          <CartesianGrid stroke={chartColors.grid} vertical={false} />
          <XAxis dataKey="label" tick={axisTick} stroke={chartColors.grid} />
          <YAxis allowDecimals={false} tick={axisTick} stroke={chartColors.grid} />
          <Tooltip {...tooltipStyle} />
          <Bar
            dataKey="count"
            name="Ascents"
            fill={chartColors.series}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ChartFrame>
    </>
  );
}
