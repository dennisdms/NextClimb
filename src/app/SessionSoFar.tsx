"use client";

import { useState } from "react";
import { type Discipline, disciplineLabel } from "@/domain/discipline";
import { summarizeSession } from "@/domain/session";
import type { StoredClimb } from "@/repo/climbs";
import { ClimbList } from "./ClimbList";
import { SessionTimeline } from "./SessionTimeline";
import { Pyramid } from "./stats/PyramidChart";

type View = "climbs" | "pyramid" | "timeline";
const VIEWS: readonly { value: View; label: string }[] = [
  { value: "pyramid", label: "Pyramid" },
  { value: "timeline", label: "Timeline" },
  { value: "climbs", label: "Climbs" },
];

/**
 * The session so far, as one record under the log form: the grade pyramid of
 * one discipline, its timeline (each climb by time and grade), or its climbs —
 * one at a time, picked at the top of the card. Grades only compare within a discipline, which follows the log form's
 * picker; that picker also carries every discipline's count and top grade.
 */
export function SessionSoFar({ climbs, discipline }: { climbs: StoredClimb[]; discipline: Discipline }) {
  const [view, setView] = useState<View>("pyramid");
  const { total, disciplines } = summarizeSession(climbs);
  const label = disciplineLabel(discipline);
  const picked = disciplines.some((d) => d.discipline === discipline);
  // With nothing logged in this discipline there's no chart to pick.
  const shown: View = picked ? view : "climbs";

  return (
    <section aria-label="Session so far" className="card so-far">
      {picked ? (
        <div className="segmented so-far-picker" role="group" aria-label="Show">
          {VIEWS.map((v) => (
            <button
              key={v.value}
              type="button"
              className="segment"
              aria-pressed={shown === v.value}
              onClick={() => setView(v.value)}
            >
              {v.label}
            </button>
          ))}
        </div>
      ) : null}
      {shown === "pyramid" ? (
        <div className="so-far-view" data-discipline={discipline}>
          <Pyramid climbs={climbs} window="all" discipline={discipline} />
        </div>
      ) : null}
      {shown === "timeline" ? (
        <div className="so-far-view" data-discipline={discipline}>
          <SessionTimeline climbs={climbs} discipline={discipline} />
        </div>
      ) : null}
      {/* Always mounted, even when hidden or with no climbs left: the list
          holds the "Deleted · Undo" row for a climb just removed. */}
      <div className="so-far-view" hidden={shown !== "climbs"}>
        <ClimbList
          climbs={climbs}
          discipline={discipline}
          emptyMessage={total > 0 ? `No ${label.toLowerCase()} climbs yet.` : "No climbs yet — log your first one above."}
          timeOnly
        />
      </div>
    </section>
  );
}
