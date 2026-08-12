"use client";

import { useMemo, useState } from "react";
import type { Ascent } from "@/domain/ascent";
import { DISCIPLINES, type Discipline } from "@/domain/discipline";
import { gradePyramid, type TimeWindow, withinWindow } from "@/domain/stats";
import { DisciplinePicker, TimeWindowPicker } from "../charts/controls";
import { disciplineColor } from "../charts/theme";

/**
 * Grade pyramid (ticket 02): how many ascents at each grade, for one discipline
 * over a chosen window. All aggregation is the pure `gradePyramid` reduction
 * (ADR-0003); this component only holds the two filter selections and renders.
 *
 * Rendered as a centered population pyramid (ADR-0004) rather than through
 * Recharts like the other views: each grade is a row, hardest at the top down to
 * the lowest send, and every bar is centered and mirrored about the midline —
 * wider with more ascents. Bar widths are normalized to the busiest grade so the
 * shape reads at any volume. The `isTarget` row (next grade to aim for) is left
 * empty apart from its grade label.
 */
export function PyramidChart({ ascents }: { ascents: Ascent[] }) {
  const [discipline, setDiscipline] = useState<Discipline>(DISCIPLINES[0]);
  const [window, setWindow] = useState<TimeWindow>("all");

  const bars = useMemo(
    () => gradePyramid(withinWindow(ascents, window), discipline),
    [ascents, window, discipline],
  );

  const maxCount = Math.max(1, ...bars.map((b) => b.count));
  const color = disciplineColor(discipline);

  return (
    <>
      <div className="controls">
        <TimeWindowPicker value={window} onChange={setWindow} />
        <div className="controls-row">
          <DisciplinePicker value={discipline} onChange={setDiscipline} />
        </div>
      </div>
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
