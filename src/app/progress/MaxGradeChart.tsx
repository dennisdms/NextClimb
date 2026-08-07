"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Ascent } from "@/domain/ascent";
import { DISCIPLINES, type Discipline } from "@/domain/discipline";
import { gradesFor } from "@/domain/grades";
import { type Period } from "@/domain/period";
import { maxGradePerPeriod, type TimeWindow, withinWindow } from "@/domain/stats";
import { ChartFrame } from "../charts/ChartFrame";
import { DisciplinePicker, PeriodToggle, TimeWindowPicker } from "../charts/controls";
import { axisTick, chartColors, disciplineColor, tooltipStyle } from "../charts/theme";

/**
 * Max-grade-over-time (ticket 03): the hardest send per period, per discipline —
 * the core "improving or plateauing?" view. The plotted value is the grade's
 * ordinal (so the axis is evenly spaced and orders correctly); the Y ticks and
 * tooltip translate that ordinal back to the grade label. Empty periods carry a
 * `null` ordinal; `connectNulls` bridges those gaps so sparse logging (a send,
 * then a few quiet periods, then another) still reads as one continuous trend
 * line instead of collapsing into isolated dots.
 */
export function MaxGradeChart({ ascents }: { ascents: Ascent[] }) {
  const [discipline, setDiscipline] = useState<Discipline>(DISCIPLINES[0]);
  const [window, setWindow] = useState<TimeWindow>("all");
  const [period, setPeriod] = useState<Period>("month");

  const scale = gradesFor(discipline);
  const points = useMemo(
    () => maxGradePerPeriod(withinWindow(ascents, window), discipline, period),
    [ascents, window, discipline, period],
  );

  return (
    <>
      <div className="controls">
        <TimeWindowPicker value={window} onChange={setWindow} />
        <div className="controls-row">
          <DisciplinePicker value={discipline} onChange={setDiscipline} />
          <PeriodToggle value={period} onChange={setPeriod} />
        </div>
      </div>
      <ChartFrame
        isEmpty={points.length === 0}
        emptyMessage="No ascents in this discipline and window yet."
      >
        <LineChart data={points} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid stroke={chartColors.grid} vertical={false} />
          <XAxis dataKey="label" tick={axisTick} stroke={chartColors.grid} />
          <YAxis
            allowDecimals={false}
            domain={[0, scale.length - 1]}
            tick={axisTick}
            stroke={chartColors.grid}
            width={52}
            tickFormatter={(value: number) => scale[value] ?? ""}
          />
          <Tooltip
            {...tooltipStyle}
            formatter={(value) => [
              scale[value as number] ?? "—",
              "Hardest send",
            ]}
          />
          <Line
            type="monotone"
            dataKey="order"
            name="Hardest send"
            stroke={disciplineColor(discipline)}
            strokeWidth={2.5}
            dot={{ r: 3, fill: disciplineColor(discipline), strokeWidth: 0 }}
            activeDot={{ r: 5 }}
            connectNulls={true}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartFrame>
    </>
  );
}
