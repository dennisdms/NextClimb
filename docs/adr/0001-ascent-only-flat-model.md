# Ascent-only, flat data model

Most climb loggers model a **Problem/Route** entity that ascents hang off of,
plus a **Session** grouping and per-attempt **outcomes** (flash/redpoint/fell).
We deliberately model **none** of that. The only entity is an **Ascent** =
`{ timestamp, discipline, grade }`, stored as a flat, append-only list.

Consequences, accepted knowingly:

- **No projecting.** Because a Problem has no identity, the tool cannot say "sent
  on your 4th session" or show a "current projects" list. Progress is expressed
  only through aggregates (max grade over time, grade pyramid, volume).
- **No failures.** Only successful climbs are recorded, so there is no attempt
  count, no send-rate, and no flash vs. redpoint distinction. An Ascent existing
  *is* the success.
  *Superseded by [ADR-0006](0006-climb-outcomes.md): climbs now carry an
  outcome (attempt, flash, send, repeat).*
- **No sessions.** "Sessions" are derived at read time by grouping ascents by
  day; there is no session record and nowhere to attach visit-level notes.
  *Superseded by [ADR-0005](0005-sessions.md): sessions are now a stored entity.*

Why: this is a single-user personal tool whose goal is spotting plateaus via
grade aggregates, not reconstructing the history of individual gym problems
(which are ephemeral and unnamed anyway). The flat model is trivially correct
and cheap to build; the richer model buys features the owner does not want.

This is hard to reverse because everything (schema, API, charts) is built on the
three-field shape, so it is recorded here.
