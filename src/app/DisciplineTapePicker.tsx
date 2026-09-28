"use client";

import { DISCIPLINES, type Discipline, disciplineLabel } from "@/domain/discipline";

// "Top-rope" wraps to two lines in the narrow 3-up mobile picker, stretching
// every option (grid rows stretch to the tallest cell). Abbreviate just the
// picker's visible text; the full name stays the button's accessible name.
const DISCIPLINE_OPTION_TEXT: Record<Discipline, string> = {
  bouldering: "Bouldering",
  sport: "Sport",
  "top-rope": "TR",
};

/**
 * The signature three-way discipline control: one tape-coded option per
 * discipline (DESIGN.md, "Discipline Picker"). Controlled; labelled by the
 * element whose id is `labelledBy`. Used by the log form, where it also
 * scopes the session stats, and by a past session's stats.
 */
export function DisciplineTapePicker({
  value,
  onChange,
  labelledBy,
}: {
  value: Discipline;
  onChange: (next: Discipline) => void;
  labelledBy: string;
}) {
  return (
    <div className="discipline-picker" role="group" aria-labelledby={labelledBy}>
      {DISCIPLINES.map((d) => (
        <button
          key={d}
          type="button"
          className="discipline-option"
          data-discipline={d}
          aria-pressed={d === value}
          aria-label={disciplineLabel(d)}
          onClick={() => onChange(d)}
        >
          <span className="tape-dot" aria-hidden="true" />
          <span className="discipline-option-label" aria-hidden="true">
            {DISCIPLINE_OPTION_TEXT[d]}
          </span>
        </button>
      ))}
    </div>
  );
}
