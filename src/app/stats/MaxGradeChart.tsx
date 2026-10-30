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
import type { Climb } from "@/domain/climb";
import { DISCIPLINES, type Discipline } from "@/domain/discipline";
import { gradesFor } from "@/domain/grades";
import { type Period } from "@/domain/period";
import { ASCENT_OUTCOMES } from "@/domain/outcome";
import { type MaxGradePoint, maxGradePerPeriod, type TimeWindow, withinWindow } from "@/domain/stats";
import { ChartFrame } from "../charts/ChartFrame";
import { DisciplinePicker, PeriodToggle } from "../charts/controls";
import { OutcomeLegend } from "../charts/OutcomeLegend";
import { axisTick, chartColors, disciplineColor, tooltipStyle } from "../charts/theme";
import { OutcomeIcon, OutcomeTile } from "../OutcomeIcon";

/** Progress only ever plots ascents (ADR-0006), so its key has no attempt. */

/**
 * Max-grade-over-time (ticket 03): the hardest ascent per period, per discipline —
 * the core "improving or plateauing?" view. The plotted value is the grade's
 * ordinal (so the axis is evenly spaced and orders correctly); the Y ticks and
 * tooltip translate that ordinal back to the grade label. Empty periods carry a
 * `null` ordinal; `connectNulls` bridges those gaps so sparse logging (a send,
 * then a few quiet periods, then another) still reads as one continuous trend
 * line instead of collapsing into isolated dots. Each dot carries the icon of
 * how that hardest climb went (flash, send, or repeat); attempts never count.
 */
export function MaxGradeChart({
  climbs,
  window,
}: {
  climbs: Climb[];
  window: TimeWindow;
}) {
  const [discipline, setDiscipline] = useState<Discipline>(DISCIPLINES[0]);
  const [period, setPeriod] = useState<Period>("month");

  const scale = gradesFor(discipline);
  const points = useMemo(
    () => maxGradePerPeriod(withinWindow(climbs, window), discipline, period),
    [climbs, window, discipline, period],
  );

  return (
    <>
      <div className="controls">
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
            formatter={(value, _name, item) => {
              const outcome = (item.payload as MaxGradePoint).outcome;
              const grade = scale[value as number] ?? "—";
              return [
                <span key="value" className="tooltip-count" data-discipline={discipline}>
                  {grade}
                  {outcome ? <OutcomeTile outcome={outcome} iconSize={11} small labelled /> : null}
                </span>,
                "Hardest ascent",
              ];
            }}
          />
          <Line
            type="monotone"
            dataKey="order"
            name="Hardest ascent"
            stroke={disciplineColor(discipline)}
            strokeWidth={2.5}
            dot={({ cx, cy, payload, index }: { cx?: number; cy?: number; payload?: MaxGradePoint; index?: number }) =>
              payload?.outcome && cx !== undefined && cy !== undefined ? (
                <g key={index}>
                  <circle cx={cx} cy={cy} r={9} fill={disciplineColor(discipline)} stroke="var(--panel)" strokeWidth={2} />
                  <OutcomeIcon outcome={payload.outcome} size={12} x={cx} y={cy} />
                </g>
              ) : (
                <g key={index} />
              )
            }
            activeDot={false}
            connectNulls={true}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartFrame>
      {points.length > 0 ? <OutcomeLegend discipline={discipline} outcomes={ASCENT_OUTCOMES} /> : null}
    </>
  );
}
