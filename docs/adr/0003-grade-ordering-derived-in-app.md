# Grade ordering is derived in the application, not stored

A Grade must be **ordered and comparable** (CONTEXT.md) so later views can chart
progress. The stored value is the grade's canonical label (`"V4"`, `"5.11c"`).
Those labels do not sort correctly under text collation (`"V10" < "V2"`,
`"5.10a" < "5.6"`), so ordering has to come from somewhere. We derive it **in the
application** from the grade catalog (`gradeOrder` / `compareGrades` in
`src/domain/grades.ts`), rather than persisting a separate ordinal/rank column.

Why:

- The Ascent schema is deliberately **exactly `{ timestamp, discipline, grade }`**
  (ADR-0001, and ticket 01's acceptance criteria). A stored `gradeOrder` column
  would be a fourth, denormalized field that can drift out of sync with `grade`.
- A grade only has a well-defined order **within a discipline** — `V4` and `5.11c`
  are not comparable. A single stored ordinal column would therefore be
  meaningless across disciplines, and every query that used it would still have to
  scope to one discipline. The catalog already encodes exactly this per-discipline
  order.
- The store is tiny and single-user (ADR-0002). The aggregate views (grade
  pyramid, max-grade-over-time) load a discipline's ascents and reduce them in
  application code, where `gradeOrder`/`compareGrades` are available and unit
  tested — they do not need `ORDER BY grade` at the database level.

Consequence / how "stored so they sort correctly" is satisfied: grades are stored
as **validated, enumerated catalog values** (never free text), each of which maps
deterministically to a correct difficulty ordinal. The order is a total function
of the stored value, so it is always recoverable and always correct — it simply
lives in the domain layer instead of a column.

This is reversible: if a future need requires database-level grade sorting, add a
derived `gradeOrder` column (populated from the catalog on write) via a migration.
That is the decision to revisit, which is why it is recorded here.
