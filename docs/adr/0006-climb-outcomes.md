# Climbs with outcomes

Supersedes the "No failures" consequence of
[ADR-0001](0001-ascent-only-flat-model.md). The stored record is now a
**Climb**, `{ timestamp, discipline, grade, outcome }`, where the outcome is one
of exactly four values: **attempt**, **flash**, **send**, **repeat**. An
**Ascent** is a Climb whose outcome is not an attempt. Problems/routes remain
unmodelled, so a repeat or an attempt is not linked to any earlier climb — the
climber says which it was at the wall.

Rules:

- **Attempts never count as ascents.** The hardest-grade views (Progress, a
  session's top grade, the pyramid's target row) reduce over ascents only.
  Counts (pyramid bars, volume) include every climb, broken down by outcome.
  When two ascents tie for hardest, the better outcome is reported (flash,
  then send, then repeat), so a period's Progress point shows its best climb.
- **One table, renamed.** `0002_climb_outcomes` renames `ascents` to `climbs`
  in place and adds `outcome NOT NULL DEFAULT 'send'`. Every row recorded
  before this change was a success with no flash/repeat distinction, so `send`
  is the honest default. No rows are copied or dropped.
- **Outcome is a mark, not a hue.** Color still means discipline (the Tape
  Code Rule, DESIGN.md). Every ascent is the same solid tape with an icon in
  the middle (a yellow bolt for a flash, a check for a send, an "again" arrow
  for a repeat); an attempt is an empty tape outline with an x (DESIGN.md,
  Outcome Marks). Fading the tape by outcome, striping it, and thin edge/seam marks
  were tried and dropped: fades darkened it, stripes were busy, and thin marks
  were unreadable in stacked charts. The icon's shape carries the outcome, so
  color is never the only cue; the words appear on the log buttons, climb
  rows, and chart legends.
- **CSV.** Exports gain an `outcome` column, and import accepts only that
  format. Older exports (the six-column sessions format and the original
  three-column one) are no longer read: keeping a parser per past format cost
  more than updating an old file by hand (add an `outcome` column, `send` for
  every row) on the rare occasion it's needed.
