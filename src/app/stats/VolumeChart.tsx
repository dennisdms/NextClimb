"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, type BarShapeProps, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { Climb } from "@/domain/climb";
import {
  DISCIPLINES,
  type Discipline,
  disciplineLabel,
} from "@/domain/discipline";
import { OUTCOMES, type Outcome, totalOutcomes } from "@/domain/outcome";
import { type Period } from "@/domain/period";
import { type TimeWindow, type VolumePoint, volumeKey, volumePerPeriod, withinWindow } from "@/domain/stats";
import { ChartFrame } from "../charts/ChartFrame";
import { DisciplineFilter, PeriodToggle } from "../charts/controls";
import { OutcomeLegend } from "../charts/OutcomeLegend";
import { axisTick, chartColors, disciplineColor, tooltipStyle } from "../charts/theme";
import { OutcomeCounts, OutcomeIcon } from "../OutcomeIcon";
import { TipBox } from "../Tip";

/**
 * Volume-over-time (ticket 04): how many climbs per period, regardless of grade.
 * Buckets via the same `Period` and pure reduction as the max-grade view, so the
 * two read consistently. Disciplines can be included/excluded; each shows as its
 * own coded band, and the bars stack to the combined total.
 *
 * Each discipline's band splits into its outcome marks (DESIGN.md, Outcome
 * Marks), set apart by a small gap and stacked weakest to strongest: attempts
 * as an empty outline at the bottom, then repeats, sends, and flashes as solid
 * tape, each with its icon when the band has room. The tooltip gives every
 * outcome's count beside its tile. A single discipline gets the outcome legend
 * under the chart; several get none, since steel never appears in a chart and
 * the discipline chips above already key the colors.
 */
export function VolumeChart({
  climbs,
  window,
}: {
  climbs: Climb[];
  window: TimeWindow;
}) {
  const [disciplines, setDisciplines] = useState<Discipline[]>([...DISCIPLINES]);
  const [period, setPeriod] = useState<Period>("month");

  const points = useMemo(
    () => volumePerPeriod(withinWindow(climbs, window), disciplines, period),
    [climbs, window, disciplines, period],
  );

  // Stack in canonical discipline order, so a band always sits in the same
  // place regardless of toggle order; within it, outcomes weakest to strongest.
  const shown = DISCIPLINES.filter((d) => disciplines.includes(d));
  const bands = shown.flatMap((discipline) =>
    OUTCOMES.map((outcome) => ({ discipline, outcome, key: volumeKey(discipline, outcome) })),
  );
  const data = useMemo(() => points.map((point) => ({ point, ...point })), [points]);
  // Only the top-most non-empty band of each bar gets the rounded cap, so the
  // cap survives a bar whose top bands are empty.
  const isCap = (point: ChartPoint, index: number) =>
    point[bands[index].key] > 0 && bands.slice(index + 1).every((b) => point[b.key] === 0);

  return (
    <>
      <div className="controls">
        <div className="controls-row">
          <DisciplineFilter selected={disciplines} onChange={setDisciplines} />
          <PeriodToggle value={period} onChange={setPeriod} />
        </div>
      </div>
      <ChartFrame
        isEmpty={points.length === 0}
        emptyMessage="No climbs in the selected disciplines and window yet."
      >
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: -16 }}>
          <CartesianGrid stroke={chartColors.grid} vertical={false} />
          <XAxis dataKey="label" tick={axisTick} stroke={chartColors.grid} />
          <YAxis allowDecimals={false} tick={axisTick} stroke={chartColors.grid} />
          <Tooltip
            cursor={tooltipStyle.cursor}
            content={({ active, payload, label }) => (
              <VolumeTooltip
                active={active}
                point={(payload?.[0]?.payload as ChartPoint | undefined)?.point}
                label={String(label ?? "")}
                disciplines={shown}
              />
            )}
          />
          {bands.map(({ discipline, outcome, key }, i) => (
            <Bar
              key={key}
              dataKey={key}
              stackId="volume"
              fill={disciplineColor(discipline)}
              shape={(props: BarShapeProps) => (
                <BandShape {...props} cap={isCap(props.payload as ChartPoint, i)} outcome={outcome} />
              )}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartFrame>
      {points.length > 0 && shown.length === 1 ? <OutcomeLegend discipline={shown[0]} /> : null}
    </>
  );
}

type ChartPoint = VolumePoint & { point: VolumePoint };

/** The period's climbs per shown discipline, top band first: its total, then a count beside each outcome's icon. */
function VolumeTooltip({
  active,
  point,
  label,
  disciplines,
}: {
  active?: boolean;
  point?: VolumePoint;
  label: string;
  disciplines: Discipline[];
}) {
  if (!active || !point) return null;
  const rows = disciplines
    .map((discipline) => {
      const counts = Object.fromEntries(OUTCOMES.map((o) => [o, point[volumeKey(discipline, o)]])) as Record<
        Outcome,
        number
      >;
      return { discipline, counts, total: totalOutcomes(counts) };
    })
    .filter((row) => row.total > 0)
    .reverse();
  return (
    <TipBox label={label}>
      {/* One grid, so each outcome's counts line up in a column across disciplines. */}
      <div className="tooltip-grid">
        {rows.map(({ discipline, counts, total }) => (
          <div key={discipline} className="tooltip-row" data-discipline={discipline}>
            <span className="tooltip-discipline">
              {disciplineLabel(discipline)} {total}
            </span>
            <OutcomeCounts counts={counts} aligned />
          </div>
        ))}
      </div>
    </TipBox>
  );
}

/** Gap (px) between neighboring bands, so each outcome reads as its own block. */
const BAND_GAP = 2;

/**
 * One band of a stacked bar: solid tape for an ascent or an empty tape outline
 * for attempts, with the outcome's icon centered when there is room. Every
 * band is a small rounded block, its top trimmed by `BAND_GAP` to part it from the next.
 */
function BandShape({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  cap,
  outcome,
  fill,
}: BarShapeProps & { cap: boolean; outcome: Outcome }) {
  const gap = cap ? 0 : Math.min(BAND_GAP, height / 2);
  const h = height - gap;
  if (h <= 0 || width <= 0) return null;
  const top = y + gap;
  const r = Math.min(3, width / 2, h / 2);
  const icon = Math.min(16, width - 10);
  const showIcon = icon >= 10 && h >= icon + 6;
  if (outcome === "attempt") {
    return (
      <g>
        <rect
          x={x + 0.75}
          y={top + 0.75}
          width={Math.max(0, width - 1.5)}
          height={Math.max(0, h - 1.5)}
          rx={r}
          fill="none"
          stroke={fill}
          strokeWidth={1.5}
        />
        {showIcon ? <OutcomeIcon outcome="attempt" size={icon} tape={fill} x={x + width / 2} y={top + h / 2} /> : null}
      </g>
    );
  }
  return (
    <g>
      <rect x={x} y={top} width={width} height={h} rx={r} fill={fill} />
      {showIcon ? <OutcomeIcon outcome={outcome} size={icon} x={x + width / 2} y={top + h / 2} /> : null}
    </g>
  );
}
