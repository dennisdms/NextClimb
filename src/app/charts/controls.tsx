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
            data-value={option}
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
      labelFor={(p) => (p === "day" ? "Day" : p === "week" ? "Week" : "Month")}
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
 * Include/exclude filter for the volume view — the one chart that spans several
 * disciplines at once. It reuses the segmented look of the single-select pickers,
 * but each segment is an independent toggle, so any combination can be shown; the
 * active segments wear their coded tape color, doubling as the chart's legend. At
 * least one discipline is always left selected so the chart never empties itself —
 * the last remaining segment is disabled to enforce it.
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
      <div className="segmented" role="group">
        {DISCIPLINES.map((discipline) => (
          <button
            key={discipline}
            type="button"
            className="segment"
            data-value={discipline}
            aria-pressed={isSelected(discipline)}
            disabled={onlyOneLeft && isSelected(discipline)}
            onClick={() => toggle(discipline)}
          >
            {disciplineLabel(discipline)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
