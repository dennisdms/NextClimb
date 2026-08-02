"use client";

import { type FormEvent, useEffect, useState, useTransition } from "react";
import { DISCIPLINES, disciplineLabel } from "@/domain/discipline";
import { gradesFor } from "@/domain/grades";
import { logAscent } from "./actions";

/** Format a Date as the local value a <input type="datetime-local"> expects. */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function LogAscentForm() {
  // Discipline drives which grade scale is offered; keep grade in range on change.
  const [discipline, setDiscipline] = useState<(typeof DISCIPLINES)[number]>(
    DISCIPLINES[0],
  );
  const grades = gradesFor(discipline);
  const [grade, setGrade] = useState<string>(grades[0]);

  // Default the timestamp to "now" on mount (client-only to avoid hydration skew).
  const [now, setNow] = useState("");
  useEffect(() => setNow(toLocalInputValue(new Date())), []);

  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onDisciplineChange(next: (typeof DISCIPLINES)[number]) {
    setDiscipline(next);
    setGrade(gradesFor(next)[0]);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Submit the action ourselves rather than via `<form action>` so React does
    // not auto-reset the form; the controlled selects stay authoritative and the
    // last-used discipline/grade are kept for logging several climbs in a row.
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await logAscent(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      setNow(toLocalInputValue(new Date())); // ready the next log at "now"
    });
  }

  return (
    <form onSubmit={handleSubmit} className="log-form">
      <div className="field">
        <label htmlFor="discipline">Discipline</label>
        <select
          id="discipline"
          name="discipline"
          value={discipline}
          onChange={(e) =>
            onDisciplineChange(e.target.value as (typeof DISCIPLINES)[number])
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

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
