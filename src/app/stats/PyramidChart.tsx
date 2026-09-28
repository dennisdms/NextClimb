"use client";

import { useMemo, useState } from "react";
import type { Ascent } from "@/domain/ascent";
import { DISCIPLINES, type Discipline } from "@/domain/discipline";
import { gradePyramid, type TimeWindow, withinWindow } from "@/domain/stats";
import { DisciplinePicker } from "../charts/controls";
import { disciplineColor } from "../charts/theme";

/**
 * Grade pyramid (ticket 02): how many ascents at each grade, for one discipline
 * over a chosen window. All aggregation is the pure `gradePyramid` reduction
 * (ADR-0003); this component only holds its discipline selection and renders; the
 * window is shared across the stats page and passed in.
 *
 * Rendered as a centered population pyramid (ADR-0004) rather than through
 * Recharts like the other views: each grade is a row, hardest at the top down to
 * the lowest send, and every bar is centered and mirrored about the midline —
 * wider with more ascents. Bar widths are normalized to the busiest grade so the
 * shape reads at any volume. The `isTarget` row (next grade to aim for) is left
 * empty apart from its grade label.
 */
export function PyramidChart({
  ascents,
  window,
}: {
  ascents: Ascent[];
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
      <Pyramid ascents={ascents} window={window} discipline={discipline} />
    </>
  );
}

/**
 * The pyramid itself, for a discipline chosen elsewhere: by PyramidChart's own
 * picker on the Stats page, or by the log form's picker in the session stats.
 */
export function Pyramid({
  ascents,
  window,
  discipline,
}: {
  ascents: Ascent[];
  window: TimeWindow;
  discipline: Discipline;
}) {
  const bars = useMemo(
    () => gradePyramid(withinWindow(ascents, window), discipline),
    [ascents, window, discipline],
  );

  const maxCount = Math.max(1, ...bars.map((b) => b.count));
  const color = disciplineColor(discipline);

  return (
    <>
      {bars.length === 0 ? (
        <p className="chart-empty">
          No ascents in this discipline and window yet.
        </p>
      ) : (
        <ul className="pyramid">
          {[...bars].reverse().map((bar) => (
            <li
              key={bar.grade}
              className={`pyramid-row${bar.isTarget ? " pyramid-row--target" : ""}`}
            >
              <span className="pyramid-grade">{bar.grade}</span>
              <div className="pyramid-track">
                {!bar.isTarget && bar.count > 0 && (
                  <>
                    <div
                      className="pyramid-bar"
                      style={{
                        width: `${(bar.count / maxCount) * 100}%`,
                        background: color,
                      }}
                    />
                    <span className="pyramid-count">{bar.count}</span>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
