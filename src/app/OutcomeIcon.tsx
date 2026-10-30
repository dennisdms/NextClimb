import type { ReactNode } from "react";
import { type Outcome, outcomeLabel, STRONGEST_FIRST } from "@/domain/outcome";

/**
 * The icon at the center of an outcome's mark (DESIGN.md, Outcome Marks): a
 * yellow lightning bolt for a flash, a check for a send, a circling "again"
 * arrow for a repeat, all in near-black ink on the solid tape; and an x for an
 * attempt, drawn in the tape color itself since an attempt's mark is an empty
 * outline. Drawn on a 24-unit grid.
 *
 * `tape` is the attempt x's color: the inherited `--tape` by default, which a
 * chart spanning several disciplines overrides per band. `x`/`y` center the
 * icon inside a chart's SVG; without them it is a plain inline icon for HTML.
 */
export function OutcomeIcon({
  outcome,
  size,
  tape = "var(--tape)",
  x,
  y,
}: {
  outcome: Outcome;
  size: number;
  tape?: string;
  x?: number;
  y?: number;
}) {
  const placed = x !== undefined && y !== undefined ? { x: x - size / 2, y: y - size / 2 } : {};
  return (
    <svg
      className="outcome-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      {...placed}
    >
      {glyph(outcome, tape)}
    </svg>
  );
}

const INK = "var(--ink)";

function glyph(outcome: Outcome, tape: string): ReactNode {
  switch (outcome) {
    case "flash":
      return (
        <path
          d="M14.5 0.8 3 14.2h7.8L9 23.2 21 9.4h-7.8z"
          fill="var(--flash-mark)"
          stroke={INK}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      );
    case "send":
      return (
        <path
          d="M4.5 12.5 9.5 17.5 19.5 6.5"
          fill="none"
          stroke={INK}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "repeat":
      return (
        <g fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" />
          <path d="M3.5 3.5v5h5" />
        </g>
      );
    case "attempt":
      return (
        <path
          d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"
          fill="none"
          stroke={tape}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      );
  }
}

/**
 * A square of the current tape in an outcome's mark, its icon in the middle.
 * Decorative by default; pass `labelled` where the tile stands in for the
 * outcome's name (a tooltip), so it is announced as that name.
 */
export function OutcomeTile({
  outcome,
  iconSize = 15,
  small = false,
  labelled = false,
}: {
  outcome: Outcome;
  iconSize?: number;
  small?: boolean;
  labelled?: boolean;
}) {
  const label = outcomeLabel(outcome);
  return (
    <span
      className={`outcome-tile${small ? " outcome-tile--small" : ""}`}
      data-outcome={outcome}
      {...(labelled ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <OutcomeIcon outcome={outcome} size={iconSize} />
    </span>
  );
}

/**
 * A climb tally by outcome, strongest first: a small tile beside each count.
 * Outcomes with none are skipped, or with `aligned` left as empty cells so the
 * counts line up in a parent grid's columns. Screen readers hear each tile's
 * name.
 */
export function OutcomeCounts({ counts, aligned = false }: { counts: Record<Outcome, number>; aligned?: boolean }) {
  return (
    <span className={aligned ? "outcome-counts outcome-counts--aligned" : "outcome-counts"}>
      {(aligned ? STRONGEST_FIRST : STRONGEST_FIRST.filter((o) => counts[o] > 0)).map((o) =>
        counts[o] > 0 ? (
          <span key={o} className="tooltip-count">
            <OutcomeTile outcome={o} iconSize={11} small labelled />
            {counts[o]}
          </span>
        ) : (
          <span key={o} />
        ),
      )}
    </span>
  );
}
