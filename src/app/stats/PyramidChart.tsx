"use client";

import { useMemo, useState } from "react";
import type { Climb } from "@/domain/climb";
import { DISCIPLINES, type Discipline } from "@/domain/discipline";
import { OUTCOMES, type Outcome, totalOutcomes } from "@/domain/outcome";
import { gradePyramid, type PyramidBar as Bar, type TimeWindow, withinWindow } from "@/domain/stats";
import { outcomeBreakdown } from "../format";
import { DisciplinePicker } from "../charts/controls";
import { OutcomeLegend } from "../charts/OutcomeLegend";
import { OutcomeCounts, OutcomeIcon } from "../OutcomeIcon";
import { FloatingTip, useTip } from "../Tip";

/**
 * Grade pyramid (ticket 02): how many climbs at each grade, for one discipline
 * over a chosen window. All aggregation is the pure `gradePyramid` reduction
 * (ADR-0003); this component only holds its discipline selection and renders; the
 * window is shared across the stats page and passed in.
 *
 * Rendered as a centered population pyramid (ADR-0004) rather than through
 * Recharts like the other views: each grade is a row, hardest at the top down to
 * the lowest climb, and every bar is centered and mirrored about the midline —
 * wider with more climbs. Bar widths are normalized to the busiest grade so the
 * shape reads at any volume. The `isTarget` row (next grade to top) holds at
 * most attempts, so it reads as faint or empty.
 */
export function PyramidChart({
  climbs,
  window,
}: {
  climbs: Climb[];
  window: TimeWindow;
}) {
  const [discipline, setDiscipline] = useState<Discipline>(DISCIPLINES[0]);

  return (
    <>
      <div className="controls">
        <div className="controls-row">
          <DisciplinePicker value={discipline} onChange={setDiscipline} />
        </div>
      </div>
      <Pyramid climbs={climbs} window={window} discipline={discipline} />
    </>
  );
}

/** Share of the widest bar a segment needs before it carries its icon. */
const ICON_MIN_WIDTH = 0.07;

/**
 * The pyramid itself, for a discipline chosen elsewhere: by PyramidChart's own
 * picker on the Stats page, or by the log form's picker in the session stats.
 *
 * Each bar is split into outcome segments, mirrored so it stays centered:
 * flashes at the core, then sends, repeats, and attempts at the tips. Every
 * segment is the discipline's tape in that outcome's mark (DESIGN.md, Outcome
 * Marks), with its icon when wide enough; its total sits at the end of the row.
 * Hovering, focusing, or tapping a row opens a small tip with the count beside
 * each outcome's tile.
 */
export function Pyramid({
  climbs,
  window,
  discipline,
}: {
  climbs: Climb[];
  window: TimeWindow;
  discipline: Discipline;
}) {
  const bars = useMemo(
    () => gradePyramid(withinWindow(climbs, window), discipline),
    [climbs, window, discipline],
  );

  const maxCount = Math.max(1, ...bars.map((b) => b.count));

  return (
    <>
      {bars.length === 0 ? (
        <p className="chart-empty">
          No climbs in this discipline and window yet.
        </p>
      ) : (
        <>
          <ul className="pyramid" data-discipline={discipline}>
            {[...bars].reverse().map((bar, row) => (
              <PyramidRow key={bar.grade} bar={bar} maxCount={maxCount} tipBelow={row < 2} />
            ))}
          </ul>
          <OutcomeLegend discipline={discipline} />
        </>
      )}
    </>
  );
}

/**
 * One grade's row. A row with climbs opens a tip on hover, focus, or tap: its
 * grade and total, then the count beside each outcome's tile.
 */
function PyramidRow({ bar, maxCount, tipBelow }: { bar: Bar; maxCount: number; tipBelow: boolean }) {
  const { open, anchorProps } = useTip<HTMLLIElement>({ focusable: true, tappable: true });
  const climbed = bar.count > 0;
  return (
    <li
      className={`pyramid-row${bar.isTarget ? " pyramid-row--target" : ""}`}
      {...(climbed ? { ...anchorProps, "aria-label": `${bar.grade}: ${outcomeBreakdown(bar.counts)}` } : {})}
    >
      <span className="pyramid-grade">{bar.grade}</span>
      <div className="pyramid-track">{climbed && <PyramidBar counts={bar.counts} maxCount={maxCount} />}</div>
      <span className="pyramid-count">{climbed ? bar.count : null}</span>
      {open ? (
        <FloatingTip label={`${bar.grade} · ${bar.count}`} below={tipBelow} hidden>
          <OutcomeCounts counts={bar.counts} />
        </FloatingTip>
      ) : null}
    </li>
  );
}

function PyramidBar({ counts, maxCount }: { counts: Record<Outcome, number>; maxCount: number }) {
  const total = totalOutcomes(counts);
  // Each half of the bar holds half of every outcome, tip to core; the core
  // (the strongest outcome climbed, flash when there is one) is one segment
  // spanning both halves, so the bar never splits at the midline.
  // OUTCOMES runs weakest to strongest, which is tip to core.
  const present = OUTCOMES.filter((o) => counts[o] > 0);
  const core = present[present.length - 1];
  const half = present.slice(0, -1);
  const segments = [
    ...half.map((o) => ({ outcome: o, grow: counts[o] / 2, key: `l-${o}` })),
    { outcome: core, grow: counts[core], key: "core" },
    ...[...half].reverse().map((o) => ({ outcome: o, grow: counts[o] / 2, key: `r-${o}` })),
  ];

  return (
    <div className="pyramid-bar" style={{ width: `${(total / maxCount) * 100}%` }}>
      {segments.map(({ outcome, grow, key }) => (
        <div key={key} className="pyramid-segment" data-outcome={outcome} style={{ flex: `${grow} 1 0` }}>
          {grow / maxCount >= ICON_MIN_WIDTH ? <OutcomeIcon outcome={outcome} size={17} /> : null}
        </div>
      ))}
    </div>
  );
}
