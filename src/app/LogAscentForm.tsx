"use client";

import { type FormEvent, useEffect, useState, useTransition } from "react";
import type { Discipline } from "@/domain/discipline";
import { gradesFor } from "@/domain/grades";
import { logAscent } from "./actions";
import { DisciplineTapePicker } from "./DisciplineTapePicker";

/** Format a Date as the local value a <input type="datetime-local"> expects. */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/**
 * The log form. Its discipline is controlled by the parent, which also scopes
 * the session stats to it; the form keeps its grade in range when it changes.
 */
export function LogAscentForm({
  discipline,
  onDisciplineChange: setDiscipline,
}: {
  discipline: Discipline;
  onDisciplineChange: (next: Discipline) => void;
}) {
  // Discipline drives which grade scale is offered; keep grade in range on change.
  const grades = gradesFor(discipline);
  const [grade, setGrade] = useState<string>(grades[0]);

  // The timestamp field follows the clock (client-only to avoid hydration skew)
  // until the climber edits it. Untouched, the climb is logged at the instant of
  // submitting, to the second — the field only shows minutes, and would
  // otherwise still hold the time of the previous log.
  const [now, setNow] = useState("");
  const [edited, setEdited] = useState(false);
  useEffect(() => {
    if (edited) return;
    setNow(toLocalInputValue(new Date()));
    const id = window.setInterval(() => setNow(toLocalInputValue(new Date())), 15_000);
    return () => window.clearInterval(id);
  }, [edited]);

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
    if (!edited) {
      formData.set("timestamp", new Date().toISOString());
    } else if (typeof local === "string" && local !== "") {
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
      // Ready the next log at "now", following the clock again.
      setEdited(false);
      setNow(toLocalInputValue(new Date()));
    });
  }

  return (
    <form onSubmit={handleSubmit} className="log-form" data-discipline={discipline}>
      <input type="hidden" name="discipline" value={discipline} />

      <div className="field field-discipline">
        <span className="field-label" id="discipline-label">
          Discipline
        </span>
        <DisciplineTapePicker
          value={discipline}
          onChange={onDisciplineChange}
          labelledBy="discipline-label"
        />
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
          onChange={(e) => {
            setEdited(true);
            setNow(e.target.value);
          }}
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
