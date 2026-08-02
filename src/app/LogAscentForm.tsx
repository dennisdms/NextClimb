"use client";

import { useActionState, useEffect, useState } from "react";
import { DISCIPLINES, disciplineLabel } from "@/domain/discipline";
import { gradesFor } from "@/domain/grades";
import { type LogAscentState, logAscent } from "./actions";

const INITIAL: LogAscentState = {};

/** Format a Date as the local value a <input type="datetime-local"> expects. */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function LogAscentForm() {
  const [state, formAction, pending] = useActionState(logAscent, INITIAL);

  // Discipline drives which grade scale is offered; keep grade in range on change.
  const [discipline, setDiscipline] = useState<(typeof DISCIPLINES)[number]>(
    DISCIPLINES[0],
  );
  const grades = gradesFor(discipline);
  const [grade, setGrade] = useState<string>(grades[0]);

  function onDisciplineChange(next: (typeof DISCIPLINES)[number]) {
    setDiscipline(next);
    setGrade(gradesFor(next)[0]);
  }

  // Default the timestamp to "now" on mount (client-only to avoid hydration skew).
  const [now, setNow] = useState("");
  useEffect(() => setNow(toLocalInputValue(new Date())), []);

  // Reset the timestamp back to "now" after a successful save.
  useEffect(() => {
    if (state.savedAt) setNow(toLocalInputValue(new Date()));
  }, [state.savedAt]);

  return (
    <form action={formAction} className="log-form">
      <div className="field">
        <label htmlFor="discipline">Discipline</label>
        <select
          id="discipline"
          name="discipline"
          value={discipline}
          onChange={(e) =>
            onDisciplineChange(
              e.target.value as (typeof DISCIPLINES)[number],
            )
          }
        >
          {DISCIPLINES.map((d) => (
            <option key={d} value={d}>
              {disciplineLabel(d)}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="grade">Grade</label>
        <select
          id="grade"
          name="grade"
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
        >
          {grades.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="timestamp">When</label>
        <input
          id="timestamp"
          name="timestamp"
          type="datetime-local"
          value={now}
          onChange={(e) => setNow(e.target.value)}
        />
      </div>

      <button type="submit" disabled={pending}>
        {pending ? "Logging…" : "Log ascent"}
      </button>

      {state.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
