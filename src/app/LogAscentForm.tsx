"use client";

import { type FormEvent, useEffect, useState, useTransition } from "react";
import { DISCIPLINES, type Discipline, disciplineLabel } from "@/domain/discipline";
import { gradesFor } from "@/domain/grades";
import { logAscent } from "./actions";

// "Top-rope" wraps to two lines in the narrow 3-up mobile picker, stretching
// every option (grid rows stretch to the tallest cell). Abbreviate just the
// picker's visible text; the full name stays the button's accessible name.
const DISCIPLINE_OPTION_TEXT: Record<Discipline, string> = {
  bouldering: "Bouldering",
  sport: "Sport",
  "top-rope": "TR",
};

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
  const [discipline, setDiscipline] = useState<Discipline>(DISCIPLINES[0]);
  const grades = gradesFor(discipline);
  const [grade, setGrade] = useState<string>(grades[0]);

  // Default the timestamp to "now" on mount (client-only to avoid hydration skew).
  const [now, setNow] = useState("");
  useEffect(() => setNow(toLocalInputValue(new Date())), []);

  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onDisciplineChange(next: Discipline) {
    setDiscipline(next);
    setGrade(gradesFor(next)[0]);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Submit the action ourselves rather than via `<form action>` so React does
    // not auto-reset the form; the controlled inputs stay authoritative and the
    // last-used discipline/grade are kept for logging several climbs in a row.
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    // The datetime-local input yields a bare wall-clock string with no zone
    // (e.g. "2026-08-11T14:00"). Resolve it to an absolute instant here on the
    // client, where the local timezone is correct — otherwise the server action
    // parses it in the server's zone (UTC) and the stored time is shifted. Send
    // an ISO string with offset, matching the undo/re-log path in HistoryList.
    const local = formData.get("timestamp");
    if (typeof local === "string" && local !== "") {
      const instant = new Date(local);
      if (!Number.isNaN(instant.getTime())) {
        formData.set("timestamp", instant.toISOString());
      }
    }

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
    <form onSubmit={handleSubmit} className="log-form" data-discipline={discipline}>
      <input type="hidden" name="discipline" value={discipline} />

      <div className="field field-discipline">
        <span className="field-label" id="discipline-label">
          Discipline
        </span>
        <div
          className="discipline-picker"
          role="group"
          aria-labelledby="discipline-label"
        >
          {DISCIPLINES.map((d) => (
            <button
              key={d}
              type="button"
              className="discipline-option"
              data-discipline={d}
              aria-pressed={d === discipline}
              aria-label={disciplineLabel(d)}
              onClick={() => onDisciplineChange(d)}
            >
              <span className="tape-dot" aria-hidden="true" />
              <span className="discipline-option-label" aria-hidden="true">
                {DISCIPLINE_OPTION_TEXT[d]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="field grade-field">
        <label className="field-label" htmlFor="grade">
          Grade
        </label>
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
        <label className="field-label" htmlFor="timestamp">
          When
        </label>
        <input
          id="timestamp"
          name="timestamp"
          type="datetime-local"
          value={now}
          onChange={(e) => setNow(e.target.value)}
        />
      </div>

      <button type="submit" className="btn-log" disabled={pending}>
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
