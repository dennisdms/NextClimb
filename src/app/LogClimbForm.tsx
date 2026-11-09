"use client";

import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { DISCIPLINES, type Discipline, disciplineLabel, isDiscipline } from "@/domain/discipline";
import { type Grade, gradesFor } from "@/domain/grades";
import { isOutcome, OUTCOMES, type Outcome, outcomeLabel } from "@/domain/outcome";
import { logClimb } from "./actions";
import { OutcomeIcon } from "./OutcomeIcon";
import { GradeWheel } from "./GradeWheel";

/** Format a Date as the local value a <input type="datetime-local"> expects. */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/**
 * The log form, kept compact and unlabelled (each control names itself): a
 * row of Discipline and When pick boxes, the grade wheel, then a row of four
 * outcome tiles, each of which logs the climb in one tap. The time is "now"
 * unless the climber opens the When box to back-date it. The grade is kept after
 * logging, for a run of climbs at one grade. Its discipline is controlled by
 * the parent, which also scopes the session stats to it; the form keeps its
 * grade in range when it changes.
 */
export function LogClimbForm({
  discipline,
  onDisciplineChange: setDiscipline,
}: {
  discipline: Discipline;
  onDisciplineChange: (next: Discipline) => void;
}) {
  // Discipline drives which grade scale is offered; keep grade in range on change.
  const grades = gradesFor(discipline);
  const [grade, setGrade] = useState<Grade>(grades[0]);

  // The timestamp field follows the clock (client-only to avoid hydration skew)
  // until the climber opens it to back-date — a tick then would clobber a
  // half-made entry in the picker. Untouched, the climb is logged at the instant of
  // submitting, to the second — the field only shows minutes, and would
  // otherwise still hold the time of the previous log.
  const [now, setNow] = useState("");
  const [edited, setEdited] = useState(false);
  // The time input stays hidden behind the When box until asked for.
  const [whenOpen, setWhenOpen] = useState(false);
  useEffect(() => {
    if (edited || whenOpen) return;
    // Tick on each minute boundary, so the shown time turns over with the clock.
    let timer: number;
    const tick = () => {
      const date = new Date();
      setNow(toLocalInputValue(date));
      timer = window.setTimeout(tick, 60_000 - (date.getSeconds() * 1000 + date.getMilliseconds()));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [edited, whenOpen]);
  // Focus follows the When box: into the input on opening, and back to the
  // box when its Now button closes it (that button unmounts with the input).
  const whenInput = useRef<HTMLInputElement>(null);
  const whenBox = useRef<HTMLButtonElement>(null);
  const refocusWhenBox = useRef(false);
  useEffect(() => {
    if (whenOpen) {
      whenInput.current?.focus();
    } else if (refocusWhenBox.current) {
      refocusWhenBox.current = false;
      whenBox.current?.focus();
    }
  }, [whenOpen]);

  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // The outcome being logged, to label its tile while the action runs.
  const [logging, setLogging] = useState<Outcome | null>(null);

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
    // Which outcome tile submitted the form.
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const outcome = submitter?.getAttribute("value");
    if (!isOutcome(outcome)) return;
    formData.set("outcome", outcome);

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

    setLogging(outcome);
    startTransition(async () => {
      const result = await logClimb(formData);
      setLogging(null);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      // Ready the next log at "now", following the clock again.
      setEdited(false);
      setWhenOpen(false);
      setNow(toLocalInputValue(new Date()));
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      // Enter in a field would submit through the first tile and log an
      // attempt nobody chose; only a pressed outcome tile logs.
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
      className="log-form"
      data-discipline={discipline}
    >
      <input type="hidden" name="discipline" value={discipline} />
      <input type="hidden" name="grade" value={grade} />

      <div className="log-top">
        <div className="field">
          <div className="pick-box">
            <span className="tape-dot" aria-hidden="true" />
            <span className="pick-box-value" aria-hidden="true">
              {disciplineLabel(discipline)}
            </span>
            <ChevronDown />
            <select
              aria-label="Discipline"
              value={discipline}
              onChange={(e) => {
                if (isDiscipline(e.target.value)) onDisciplineChange(e.target.value);
              }}
            >
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {disciplineLabel(d)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={`field log-when${whenOpen ? " log-when--open" : ""}`}>
          {whenOpen ? (
            <div className="log-when-row">
              <input
                ref={whenInput}
                id="timestamp"
                aria-label="When"
                name="timestamp"
                type="datetime-local"
                value={now}
                onChange={(e) => {
                  setEdited(true);
                  setNow(e.target.value);
                }}
              />
              <button
                type="button"
                className="when-now"
                onClick={() => {
                  refocusWhenBox.current = true;
                  setEdited(false);
                  setWhenOpen(false);
                }}
              >
                Now
              </button>
            </div>
          ) : (
            <button
              ref={whenBox}
              type="button"
              aria-label={`When: now${now ? `, ${clockTime(now)}` : ""}. Change`}
              className="pick-box"
              onClick={() => {
                // Open on the current minute; the clock stops while open.
                setNow(toLocalInputValue(new Date()));
                setWhenOpen(true);
              }}
            >
              {/* "Now (8:52 AM)"; just "8:52 AM" on the narrowest phones. */}
              <span className="pick-box-value">
                <span className="when-word">Now </span>
                {now ? (
                  <span className="when-time">
                    <span className="when-paren">(</span>
                    {clockTime(now)}
                    <span className="when-paren">)</span>
                  </span>
                ) : null}
              </span>
              <ChevronDown />
            </button>
          )}
        </div>
      </div>

      <GradeWheel
        items={grades}
        value={grade}
        onChange={setGrade}
        render={(g) => <span className="stepper-grade">{g}</span>}
        label="Grade"
        upLabel="Harder grade"
        downLabel="Easier grade"
      />

      <div className="log-tiles" role="group" aria-label="Log as">
        {/* Weakest to strongest, left to right, like the grade wheel. */}
        {OUTCOMES.map((o) => (
          <button
            key={o}
            type="submit"
            name="outcome"
            value={o}
            data-outcome={o}
            className="log-tile"
            disabled={pending}
            aria-label={outcomeLabel(o)}
            aria-busy={pending && logging === o}
          >
            <OutcomeIcon outcome={o} size={20} />
            <span className="log-tile-label">
              {pending && logging === o ? "…" : outcomeLabel(o)}
            </span>
          </button>
        ))}
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

/** "8:52 AM" — a datetime-local value's time, in the device's clock format. */
function clockTime(local: string): string {
  return new Date(local).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function ChevronDown() {
  return (
    <svg className="pick-box-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M6 9l6 6 6-6"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
