# Rockclimbing Tracker

A personal tool for one climber to log indoor climbs and watch their progress
over time. It records *successes only* and keeps the model deliberately flat.

## Language

**Ascent**:
A single successful indoor climb, recorded as `{ when, discipline, grade }`.
Every stored record is a success by definition — there is no concept of a failed
or partial attempt. The Ascent is the only entity in the system.
_Avoid_: send, entry, log line, attempt (an "attempt" implies possible failure,
which we never record).

**Discipline**:
The style of a given Ascent. One of exactly three values.
_Avoid_: type, category, style.

**Bouldering**:
Ropeless climbing on short walls. Graded on the **V-scale**.
_Avoid_: problem (as a stored entity — see ADR-0001; we do not model problems).

**Sport**:
Roped lead climbing on fixed bolts. Graded on **YDS**.

**Top-rope**:
Roped climbing on a pre-hung rope. Graded on **YDS**. Distinct from Sport even
on the same wall, because it is a different (easier) feat — hence its own value.

**Grade**:
An ordered, comparable difficulty rating. Bouldering uses the **V-scale**
(V0–V17); Sport and Top-rope use **YDS** (5.6–5.15d). Ordering is first-class so
progress can be charted; grades are never free text.
_Avoid_: level, difficulty (as a free-form field).

**V-scale** / **YDS**:
The two grading systems in use. V-scale for Bouldering, YDS for the roped
disciplines. No other systems (Font, French) are supported.
