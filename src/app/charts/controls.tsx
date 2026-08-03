"use client";

import { DISCIPLINES, type Discipline, disciplineLabel } from "@/domain/discipline";
import { PERIODS, type Period } from "@/domain/period";
import { TIME_WINDOWS, type TimeWindow, timeWindowLabel } from "@/domain/stats";

/**
 * The shared filter controls the chart views sit above their plots. They are
 * plain controlled inputs — the views hold the state and pass it down — so the
 * same discipline / period / window pickers read and behave identically across
 * the pyramid, max-grade, and volume views.
 */

/** A segmented button group; the selected option is visually pressed. */
function SegmentedControl<T extends string>({
  legend,
  options,
  value,
  onChange,
  labelFor,
}: {
  legend: string;
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
  labelFor: (option: T) => string;
}) {
  return (
    <fieldset className="control">
      <legend>{legend}</legend>
      <div className="segmented">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className="segment"
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {labelFor(option)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function DisciplinePicker({
  value,
  onChange,
}: {
  value: Discipline;
  onChange: (next: Discipline) => void;
}) {
  return (
    <SegmentedControl
      legend="Discipline"
      options={DISCIPLINES}
      value={value}
      onChange={onChange}
      labelFor={disciplineLabel}
    />
  );
}

export function PeriodToggle({
  value,
  onChange,
}: {
  value: Period;
  onChange: (next: Period) => void;
}) {
  return (
    <SegmentedControl
      legend="Bucket by"
      options={PERIODS}
      value={value}
      onChange={onChange}
      labelFor={(p) => (p === "week" ? "Week" : "Month")}
    />
  );
}

export function TimeWindowPicker({
  value,
  onChange,
}: {
  value: TimeWindow;
  onChange: (next: TimeWindow) => void;
}) {
  return (
    <SegmentedControl
      legend="Window"
      options={TIME_WINDOWS}
      value={value}
      onChange={onChange}
      labelFor={timeWindowLabel}
    />
  );
}

/**
 * Include/exclude toggle for the volume view — the one chart that spans all
 * disciplines at once. At least one discipline is always left selected so the
 * chart never empties itself; the last-checked box is disabled to enforce it.
 */
export function DisciplineFilter({
  selected,
  onChange,
}: {
  selected: readonly Discipline[];
  onChange: (next: Discipline[]) => void;
}) {
  const isSelected = (d: Discipline) => selected.includes(d);
  const onlyOneLeft = selected.length === 1;

  function toggle(discipline: Discipline) {
    onChange(
      isSelected(discipline)
        ? selected.filter((d) => d !== discipline)
        : [...selected, discipline],
    );
  }

  return (
    <fieldset className="control">
      <legend>Disciplines</legend>
      <div className="checkboxes">
        {DISCIPLINES.map((discipline) => (
          <label key={discipline} className="checkbox">
            <input
              type="checkbox"
              checked={isSelected(discipline)}
              disabled={onlyOneLeft && isSelected(discipline)}
              onChange={() => toggle(discipline)}
            />
            {disciplineLabel(discipline)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
