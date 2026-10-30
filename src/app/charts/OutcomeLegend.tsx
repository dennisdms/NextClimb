import type { Discipline } from "@/domain/discipline";
import { OUTCOMES, type Outcome, outcomeLabel, STRONGEST_FIRST } from "@/domain/outcome";
import { OutcomeTile } from "../OutcomeIcon";

/**
 * The key to a single-discipline chart's outcome marks, strongest first, in
 * that discipline's tape. `outcomes` limits the key to those the chart can
 * show. Multi-discipline charts go without, since steel never appears in a
 * chart (DESIGN.md).
 */
export function OutcomeLegend({
  discipline,
  outcomes = OUTCOMES,
}: {
  discipline: Discipline;
  outcomes?: readonly Outcome[];
}) {
  return (
    <ul className="outcome-legend" data-discipline={discipline} aria-label="Outcomes">
      {STRONGEST_FIRST.filter((o) => outcomes.includes(o)).map((outcome) => (
        <li key={outcome}>
          <OutcomeTile outcome={outcome} iconSize={12} />
          {outcomeLabel(outcome)}
        </li>
      ))}
    </ul>
  );
}
