# Sessions as a stored entity

Amends [ADR-0001](0001-ascent-only-flat-model.md), which deliberately had no
sessions. A **Session** is now a stored record, `{ startedAt, endedAt }`, and
every Ascent belongs to exactly one (`ascents.session_id`, cascade-deleted with
its session). Problems/routes and attempt outcomes remain unmodelled.

Rules:

- **Explicit start and end.** Ascents can only be logged while a session is in
  progress; at most one is in progress (`endedAt IS NULL`), enforced by the
  write path. Starting while one is active returns it instead of failing.
- **End = last climb.** Ending sets `endedAt` to the latest ascent's time, so a
  session left open by mistake still records the real span. Ending a session
  with no ascents discards it.
- **Start only moves earlier.** `startedAt` is when "Start session" was pressed,
  moved back if an ascent is backdated before it. Bounds are re-fitted on every
  ascent add/remove/restore; an ended session that loses all its ascents keeps
  its bounds (so undo still has somewhere to restore into) until deleted.

Migration: `0001_sessions` backfills existing ascents in place. Sorted by time,
a gap of more than **4 hours** starts a new session; each becomes an ended
session spanning its first to last ascent. Gap-based rather than per calendar
day because SQL has no access to the climber's timezone, and a day boundary in
UTC would split evening sessions. The same rule grouped legacy
`timestamp,discipline,grade` CSVs on import, until ADR-0006 dropped older
import formats.

Import replaces all data in one transaction (restore-from-backup semantics),
so importing the same file twice never duplicates. Stats stay ascent-based.
