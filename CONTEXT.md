# Rockclimbing Tracker

A personal tool for one climber to log indoor climbs and watch their progress
over time. It records every climb with its outcome, grouped into sessions, and
otherwise keeps the model deliberately flat.

## Language

**Session**:
One visit to the wall. The climber starts a session before logging anything and
ends it when done; ending sets its end to the time of the last climb (a session
ended with no climbs is discarded). At most one session is in progress at a
time; one left idle (an hour by default) ends itself. History is a list of
sessions. See ADR-0005, ADR-0007.
_Avoid_: visit, workout, day (a session is not tied to a calendar day).

**Climb**:
A single logged indoor climb, recorded as `{ timestamp, discipline, grade, outcome }`,
always within a Session. See ADR-0006.
_Avoid_: entry, log line, route, problem (we do not model the route itself).

**Outcome**:
How a Climb went. One of exactly four values:
- **Flash** — topped on the first try.
- **Send** — topped, after earlier tries.
- **Repeat** — topped a climb already sent before.
- **Attempt** — tried and did not top.
_Avoid_: result, status.

**Ascent**:
A Climb that topped out: a flash, send, or repeat. An attempt is never an
Ascent. Hardest-grade measures (Progress, a session's top grade) count only
Ascents.
_Avoid_: using "ascent" for an attempt, or for any Climb regardless of outcome.

**Discipline**:
The style of a given Climb. One of exactly three values.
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
