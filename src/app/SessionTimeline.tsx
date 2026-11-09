"use client";

import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import type { Climb } from "@/domain/climb";
import type { Discipline } from "@/domain/discipline";
import { gradeOrder, gradesFor, isValidGrade } from "@/domain/grades";
import { type Outcome, outcomeLabel } from "@/domain/outcome";
import { ChartFrame } from "./charts/ChartFrame";
import { OutcomeLegend } from "./charts/OutcomeLegend";
import { axisTick, chartColors, disciplineColor } from "./charts/theme";
import { OutcomeIcon, OutcomeTile } from "./OutcomeIcon";

type Point = { i: number; t: number; order: number; grade: string; outcome: Outcome };

const HEIGHT = 220;
const Y_AXIS_WIDTH = 44;
const MARGIN = { top: 22, right: 14, bottom: 4, left: 0 };
/** A rest at least this long breaks the run with a labelled gap. */
const LONG_REST_MS = 5 * 60_000;

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** "12m", "1h 05m" — a rest's length. */
function restLength(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

/** The discipline's climbs, oldest first, numbered in order. */
function usePoints(climbs: Climb[], discipline: Discipline): Point[] {
  return useMemo(
    () =>
      climbs
        // A grade off the scale (legacy data) is skipped, not allowed to
        // throw and take the page down with it.
        .filter((c) => c.discipline === discipline && isValidGrade(discipline, c.grade))
        .map((c) => ({
          t: c.timestamp.getTime(),
          order: gradeOrder(discipline, c.grade),
          grade: c.grade,
          outcome: c.outcome,
        }))
        .sort((a, b) => a.t - b.t)
        .map((p, i) => ({ ...p, i })),
    [climbs, discipline],
  );
}

/** The plot area's width in px, tracked from the wrapper. */
function usePlotWidth(): [RefObject<HTMLDivElement | null>, number] {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [box, width - Y_AXIS_WIDTH - MARGIN.left - MARGIN.right];
}

/** The grade axis: just the grades climbed, plus one either side. */
function gradeAxis(points: { order: number }[], discipline: Discipline) {
  const scale = gradesFor(discipline);
  const orders = points.map((p) => p.order);
  const low = Math.max(0, Math.min(...orders) - 1);
  const high = Math.min(scale.length - 1, Math.max(...orders) + 1);
  return (
    <YAxis
      type="number"
      dataKey="order"
      domain={[low, high]}
      ticks={Array.from({ length: high - low + 1 }, (_, k) => low + k)}
      allowDecimals={false}
      tick={axisTick}
      stroke={chartColors.grid}
      width={Y_AXIS_WIDTH}
      tickFormatter={(value: number) => scale[value] ?? ""}
    />
  );
}

/** A climb's outcome mark in SVG: solid tape with its icon, or an outline. */
function Mark({
  outcome,
  cx,
  cy,
  size,
  tape,
  icon = true,
}: {
  outcome: Outcome;
  cx: number;
  cy: number;
  size: number;
  tape: string;
  icon?: boolean;
}) {
  const attempt = outcome === "attempt";
  return (
    <>
      <rect
        x={cx - size / 2}
        y={cy - size / 2}
        width={size}
        height={size}
        rx={size >= 14 ? 4 : 2}
        fill={attempt ? "var(--panel)" : tape}
        stroke={attempt ? tape : "var(--panel)"}
        strokeWidth={1.5}
      />
      {icon ? <OutcomeIcon outcome={outcome} size={Math.round(size * 0.66)} tape={tape} x={cx} y={cy} /> : null}
    </>
  );
}

/** A climb's tooltip: its place and time, then its tile, grade and outcome. */
function Tip({ discipline, point: p }: { discipline: Discipline; point: Point }) {
  return (
    <div className="chart-tip" data-discipline={discipline}>
      <p className="chart-tip-label">
        #{p.i + 1} · {clock(p.t)}
      </p>
      <span className="tooltip-count">
        <OutcomeTile outcome={p.outcome} iconSize={11} small />
        {p.grade} · {outcomeLabel(p.outcome)}
      </span>
    </div>
  );
}

/** The chart itself, for a discipline with at least one climb. */
function TimelineByOrder({ points, discipline }: { points: Point[]; discipline: Discipline }) {
  const [box, plotWidth] = usePlotWidth();
  const tape = disciplineColor(discipline);
  const rests = points
    .slice(1)
    .map((p, k) => ({ at: p.i, ms: p.t - points[k].t }))
    .filter((r) => r.ms >= LONG_REST_MS);
  const runStarts = [0, ...rests.map((r) => r.at)];
  const slot = plotWidth > 0 ? plotWidth / points.length : 18;
  const size = Math.max(8, Math.min(18, Math.floor(slot - 3)));

  return (
    <div ref={box}>
      <ChartFrame isEmpty={false} emptyMessage="" height={HEIGHT}>
        <LineChart data={points} margin={MARGIN} accessibilityLayer={false}>
          <CartesianGrid stroke={chartColors.grid} vertical={false} />
          <XAxis
            dataKey="i"
            type="number"
            domain={[-0.5, points.length - 0.5]}
            ticks={runStarts}
            interval="preserveStartEnd"
            tick={axisTick}
            stroke={chartColors.grid}
            tickFormatter={(i: number) => (points[i] ? clock(points[i].t) : "")}
          />
          {gradeAxis(points, discipline)}
          {rests.map((r) => (
            <ReferenceLine
              key={r.at}
              x={r.at - 0.5}
              stroke="var(--chalk-faint)"
              strokeDasharray="3 4"
              label={{ value: restLength(r.ms), position: "top", fill: "var(--chalk-dim)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            />
          ))}
          <Tooltip
            cursor={{ stroke: chartColors.grid }}
            content={({ active, payload }) => {
              const p = active ? (payload?.[0]?.payload as Point | undefined) : undefined;
              return p ? <Tip discipline={discipline} point={p} /> : null;
            }}
          />
          <Line
            type="linear"
            dataKey="order"
            stroke={tape}
            strokeOpacity={0.35}
            strokeWidth={1.5}
            dot={({ cx, cy, payload, index }: { cx?: number; cy?: number; payload?: Point; index?: number }) => (
              <g key={index}>
                {payload && cx !== undefined && cy !== undefined ? (
                  <Mark outcome={payload.outcome} cx={cx} cy={cy} size={size} tape={tape} icon={size >= 13} />
                ) : null}
              </g>
            )}
            activeDot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartFrame>
    </div>
  );
}

/**
 * The session's climbs in one discipline, in the order they were climbed:
 * climb by climb across (evenly spaced, so a quick run of logs never piles up),
 * grade up, each climb drawn as its outcome mark (solid tape with its icon, or
 * an empty outline for an attempt), joined by a faint line so the session's arc
 * reads — warming up, pushing, backing off. Time isn't lost: a rest of five
 * minutes or more is a dashed gap labelled with its length, the time axis
 * names when each run started, and the tooltip gives each climb's time.
 * Marks shrink to fit a long session, dropping their icon when too small.
 * Unlike Progress, attempts are plotted too, since in a session they're part
 * of the story. The grade axis spans just the grades climbed (and one either
 * side), so a session isn't flattened against the whole scale.
 */
export function SessionTimeline({ climbs, discipline }: { climbs: Climb[]; discipline: Discipline }) {
  const points = usePoints(climbs, discipline);
  if (points.length === 0) return <p className="chart-empty">No climbs in this discipline yet.</p>;
  return (
    <>
      <TimelineByOrder points={points} discipline={discipline} />
      <OutcomeLegend discipline={discipline} />
    </>
  );
}
