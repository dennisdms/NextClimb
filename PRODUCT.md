# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

<!-- A mobile-first, installable PWA (manifest + service worker + iOS web-app
meta). Mobile web is still `web`; the native install wrapper does not change the
design language. -->

## Users

One climber — the app's author — tracking their own indoor climbing. Single-user
by design (ADR-0002): no accounts, no sharing, no multi-tenant concerns. The
primary usage scene is **at the gym, on a phone, one-handed, between climbs**:
logging a just-finished climb must be fast and low-friction. Reviewing the
progress charts is a secondary, occasional act that can happen anywhere.

## Product Purpose

Log indoor climbs and watch progress over time. The app records every Climb
with its **outcome** — attempt, flash, send, or repeat (ADR-0006) — and keeps the
data model deliberately flat so that logging stays effortless and the charts stay honest.
Success for the product is: logging a climb takes a few seconds and never gets in
the way, and the four views answer "am I getting stronger?" at a glance.

## Positioning

A single-purpose personal tracker that refuses scope creep. Where general
climbing apps model projects, routes, media, and social feeds, this one models
one entity — the Climb, with its outcome — inside sessions, and nothing else. Its
distinct position is the discipline of what it leaves out: no routes or
projects, no free-text grades, no accounts. Simplicity is the product, not a phase.

## Operating Context

- **Logging happens mid-session** on a phone, so the log form is the front door
  and must work with big tap targets and minimal typing (selects, not free text).
- **Grades are discipline-specific and ordered.** Bouldering uses the V-scale
  (V0–V17); Sport and Top-rope use YDS (5.6–5.15d). Ordering is first-class so
  progress can be charted; a grade only exists if it is in its scale's catalog.
- **Three tabs** in a persistent nav: Log (the form and the session in
  progress), Stats (Pyramid — climbs per grade by outcome, Progress — hardest
  ascent per period, Volume — climbs per period by outcome, then the session history with per-session
  detail and delete/undo), and Settings (CSV import/export). Charts filter by
  discipline and time window.
- **Self-hosted, single instance.** SQLite on a persistent volume (ADR-0002);
  the whole dataset is one person's and small enough to reduce in memory.

## Capabilities and Constraints

- **The Climb is the only climbing entity:** exactly
  `{ timestamp, discipline, grade, outcome }` inside a Session (ADR-0001,
  ADR-0005, ADR-0006). Exactly four outcomes: attempt, flash, send, repeat. No
  projects, no notes, no media.
- **Exactly three disciplines:** Bouldering, Sport, Top-rope. Top-rope is kept
  distinct from Sport deliberately (a different, easier feat).
- **Two grade systems only:** V-scale and YDS. Font/French and other systems are
  explicitly out of scope. Grades are never free text.
- **Derived data is computed at read time**, not stored (ADR-0003): the store
  holds no aggregates; pyramid/max-grade/volume are pure reductions over the flat
  climb list.
- **Frozen scope (confirmed):** Log + the three chart views is the complete
  product. Future work should deepen craft within this shape, not add surfaces.
- **Stack (existing):** Next.js 16 (App Router, Server Components), React 19,
  Drizzle ORM + better-sqlite3, Recharts, TypeScript. Package manager is pnpm
  (never npm). TypeScript is pinned to 6.0.3.

## Brand Commitments

- **Name:** "Rockclimbing Tracker" (installed PWA short name: "Climbs").
- **Voice:** precise and deliberate. The domain vocabulary in CONTEXT.md is
  binding: **Climb** (never entry / log line), **Outcome** (attempt, flash,
  send, repeat), **Ascent** (a Climb that topped out — never an attempt),
  **Discipline** (never type / category / style), **Grade** (never level /
  difficulty as free text).
- **Visual constraint (user-stated, binding):** the UI should be **calm and
  simple**, with a calm, simple color scheme — matching the product's
  dead-simple design intent.
- **Visual world (user-pinned, binding):** a **dark matte concrete-gray
  climbing wall**. Raised concrete panels, fine seam hairlines, a neutral steel
  chrome accent, chalk-white text, and a disciplined **route-tape color coding**
  system — one muted, matte tape color per discipline (amber = Bouldering, teal =
  Sport, slate-blue = Top-rope). The three tape hues are used **exclusively** for
  their disciplines; all UI chrome (selected nav, focus, brand mark) uses the
  neutral steel accent so a color always means its discipline. Deliberately dark
  (the gym scene), and deliberately *not* the near-black-plus-neon "fitness
  performance" look. The primary action wears the active discipline's tape color.
  Type: Archivo (signage) with a monospace reserved for route-tape labels and
  timestamps.

## Evidence on Hand

- `CONTEXT.md` — canonical product language and the terms to avoid.
- `docs/adr/0001-ascent-only-flat-model.md`, `0002-sqlite-on-pvc.md`,
  `0003-grade-ordering-derived-in-app.md`, `0005-sessions.md`,
  `0006-climb-outcomes.md` — the durable model/storage decisions.
- `.scratch/rockclimbing-tracker/issues/01–06` — the shipped feature tickets.
- Working code for all four surfaces already exists. There is **no** real user
  research, testimonial, benchmark, or marketing content — none should be
  invented.

## Product Principles

1. **Logging is sacred.** The fastest possible path from "I just topped a climb"
   to a saved Climb, on a phone, one-handed. Everything else yields to this.
2. **Honest outcomes.** Every climb is recorded with how it went. Attempts are
   logged but never count as ascents: hardest-grade measures only ever reflect
   climbs that topped out.
3. **Honest, comparable grades.** Never mix scales on one axis; never let ordering
   come from a string sort. A grade is valid only if it is in its catalog.
4. **Simplicity is the feature.** Resist adding entities, fields, and surfaces.
   Craft goes into making the four existing views calm and clear, not into more.
5. **Calm over clever.** The interface should feel quiet and unhurried, never
   loud or gamified — progress speaks for itself.

## Accessibility & Inclusion

Mobile-first with large, forgiving tap targets (one-handed, possibly chalky
hands). Existing code already uses semantic landmarks, `aria-current`,
`aria-pressed`, `role="alert"`, and labelled controls; keep that baseline. Must
remain legible and usable in a bright gym on a phone; respect the OS light/dark
preference.
