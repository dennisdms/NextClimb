---
name: Rockclimbing Tracker
description: A dark climbing-gym wall for logging climbs and watching progress.
colors:
  wall: "#17191a"
  wall-2: "#1c1f20"
  panel: "#212527"
  panel-hi: "#282d2f"
  line: "#33383a"
  line-strong: "#3f4547"
  chalk: "#ecede9"
  chalk-dim: "#a3a8a7"
  chalk-faint: "#767b7b"
  steel: "#a4abb4"
  tape-bouldering: "#e4a34c"
  tape-sport: "#57b295"
  tape-top-rope: "#6e9bd6"
  flash-mark: "#f4d548"
  error: "#e5786b"
typography:
  display:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  body-small:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "normal"
  caption:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "normal"
  micro:
    fontFamily: "Spline Sans Mono, ui-monospace, monospace"
    fontSize: "0.76rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "normal"
  label:
    fontFamily: "Spline Sans Mono, ui-monospace, monospace"
    fontSize: "0.68rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.12em"
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  pill: "999px"
spacing:
  xs: "0.5rem"
  sm: "0.85rem"
  md: "1rem"
  lg: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.tape-bouldering}"
    textColor: "#16181a"
    rounded: "{rounded.sm}"
    padding: "0.8rem 1.2rem"
    typography: "{typography.body}"
  button-primary-hover:
    backgroundColor: "{colors.tape-bouldering}"
    textColor: "#16181a"
  chip-grade:
    backgroundColor: "{colors.wall-2}"
    textColor: "{colors.tape-bouldering}"
    rounded: "{rounded.sm}"
    padding: "0.28rem 0.6rem"
  card:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.md}"
    padding: "1.35rem 1.25rem"
  input:
    backgroundColor: "{colors.wall-2}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.sm}"
    padding: "0.6rem 0.7rem"
  discipline-option:
    backgroundColor: "{colors.wall-2}"
    textColor: "{colors.chalk-dim}"
    rounded: "{rounded.sm}"
    padding: "0.7rem 0.5rem"
  nav-link-active:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.8rem"
---

# Design System: Rockclimbing Tracker

## Overview

**Creative North Star: "The Dark Gym Wall"**

The interface is the matte concrete wall a climber stands at, phone in one chalky
hand, tapping in the grade they just topped. Everything is quiet and industrial:
a warm-neutral dark-gray ground with a faint concrete tooth, raised panels like
bolted-on volumes, a neutral steel accent for the few UI-chrome touches, chalk-white type,
and — the one place color lives — a disciplined route-tape system that codes each
discipline. Nothing glows. The calm is the point; the grade you just sent is the
loudest thing on the screen, and only because its tape color is.

This world is deliberately not two things. It is not the near-black, neon-accented
"fitness performance" look (no glow, no electric edges, no gamified streaks), and
it is not the generic white-card, cool-accent "calm SaaS" tracker (nothing about
that says climbing). It commits to the literal material of the sport instead.

**Key Characteristics:**
- Matte dark concrete ground; raised, hairline-bordered panels for surfaces.
- One coded route-tape color per discipline — the only saturated color present.
- Chalk-white Archivo signage type; monospace reserved for labels and data.
- Big, forgiving tap targets — built for one hand at the wall.
- Committed dark; no light theme.

## Colors

A near-monochrome dark-concrete field with three muted, matte accent colors that
carry meaning, never decoration.

### Primary
- **Route-Tape Amber** (#e4a34c): Codes **Bouldering** everywhere it appears —
  the discipline dot, grade badge, tape strip, chart series, and the log
  buttons' swatches when Bouldering is active.
- **Route-Tape Teal** (#57b295): Codes **Sport** in the same set of places.
- **Route-Tape Slate** (#6e9bd6): Codes **Top-rope** in the same set of places.

### Secondary
- **Steel** (#a4abb4): The neutral UI-chrome accent — the brand mark's holds and
  focus rings. Deliberately cool and desaturated so
  it never reads as a discipline color. Charts never use it: even the multi-
  discipline Volume view codes each stacked band with its own tape color.

### Outcome Marks
Outcome never changes the tape's color or strength. Every ascent is the same
solid tape with an icon in the middle; an attempt is an empty outline with its
own icon:
- **Flash:** a lightning bolt in **Flash Yellow** (#f4d548) with a near-black
  edge. The one place yellow appears.
- **Send:** a check.
- **Repeat:** a circling "again" arrow.
- **Attempt:** an empty 1.5px tape outline with an x in the tape color.
  Present, but never reads as a top.
Ascent icons are near-black ink (#16181a) on a 24-unit grid (`OutcomeIcon`).
Tallies (tooltips, summary rows) show each outcome as a small tile beside its
count, never the word; screen readers hear the tile's name. Every tip is the
app's own (`Tip.tsx`), never the browser's plain `title`, so it can carry
tiles; it opens on hover and, on a phone, on a tap (a tap elsewhere closes it).
The words appear where outcomes are introduced: the log buttons, the
climb rows, and the legend under every single-discipline chart. A mark too
small to hold its icon (a thin pyramid segment, a short Volume band) shows the
plain tape. Stacks run weakest to strongest from the bottom: attempt, repeat,
send, flash.
The pyramid's top row is the target grade, one above the hardest ascent. It
holds only attempts, so it shows as empty outlines, or nothing yet.

### Neutral
- **Concrete Wall** (#17191a): The page ground; a warm-neutral dark gray, never
  pure black.
- **Concrete Well** (#1c1f20): Recessed fields, nav tray, input backgrounds.
- **Concrete Panel** (#212527) / **Panel Hover** (#282d2f): Raised card and
  control surfaces.
- **Seam Hairline** (#33383a) / **Strong Seam** (#3f4547): 1px borders and
  dividers — the concrete's seams.
- **Chalk** (#ecede9): Primary text, and the one solid surface outside the
  tape colors: the "Start session" button. **Chalk Dim** (#a3a8a7): secondary text and
  labels. **Chalk Faint** (#767b7b): the quietest meta (scale tags, disabled).
- **Warning Red** (#e5786b): Errors, and the controls that stop or remove
  things — "End session", the swipe-to-delete panel, "Delete session". Never a
  decorative accent; kept distinct from tape amber.

### Named Rules
**The Tape Code Rule.** The three tape colors mean disciplines — amber Bouldering,
teal Sport, slate Top-rope — and nothing else. Never use a tape color decoratively
or for an unrelated accent; its meaning is the system.

**The Topped-or-Not Rule.** Hue means discipline; fill means topped. Solid tape
is an ascent, an empty outline is an attempt, and the icon in the middle says
how it was topped. Neighboring marks sit apart with a small gap so each one
reads as its own block. No stripes, textures, tints, or fades: an outcome
never makes the tape darker or paler. The icon's shape carries the outcome, so
color is never the only cue, and the words sit on the log buttons, climb rows,
and chart legends.

**The Quiet Action Rule.** Outcome color lives in data (charts, climb rows),
not on the controls that create it. The log buttons stay concrete; a small
tile carries the mark.

**The Matte Rule.** No glow, no neon, no colored halos. Accents are muted and
matte against dark concrete; emphasis comes from a color's *meaning* and from
weight, not from luminance.

## Typography

**Display / Body Font:** Archivo (with system-ui, sans-serif)
**Label / Mono Font:** Spline Sans Mono (with ui-monospace, monospace)

**Character:** Archivo is a wayfinding grotesk — it reads like clean gym signage,
sturdy and legible at a glance. Spline Sans Mono is the route-tape label printer:
it appears only on small uppercase labels and on data (timestamps, scale tags).

### Hierarchy
- **Display** (Archivo 800, 1.5rem, -0.02em): The app title only.
- **Headline** (Archivo 700, 1.15rem): Card/section headings ("Log a climb").
- **Body** (Archivo 400, 1rem, 1.5): Prose and control text.
- **Body Small** (Archivo, 0.95rem): Inputs, discipline options, list rows, the
  empty state — the workhorse control size.
- **Caption** (Archivo, 0.9rem): Subtitle, card hints, nav tabs, segment
  controls, form errors.
- **Micro** (Spline Sans Mono, 0.76rem, tabular): History timestamps.
- **Label** (Spline Sans Mono 500, 0.68rem, 0.12em, UPPERCASE): Field labels,
  control legends, and the V-scale/YDS scale tag.

### Named Rules
**The Mono-for-Data Rule.** Monospace is only for labels, timestamps, and scale
tags — the route-tape label printer. Never set prose in mono, and never use it as
a "technical" costume; it earns its place by marking data and measurement.

## Layout

A single centered column, max-width 660px, generous vertical rhythm (1.5rem
between cards), on a full-bleed dark ground. Mobile-first: the log form is a
flex-wrap row that stacks to full width on a phone, with the three-way discipline
picker always taking its own full-width row above grade/when so tap targets stay
large. One breakpoint at 560px lifts the title size and lets the nav tabs shrink
to content width. Spacing rhythm: tight within a group (0.4–0.5rem), roomy
between groups (1–1.5rem), always more space above a heading than below it.

## Elevation & Depth

Depth is tonal first, shadow second: surfaces separate mainly by stepping up the
concrete ramp (wall → well → panel → panel-hi) and by 1px seam hairlines. Raised
panels add one soft ambient shadow with real offset and blur; there are no hard
or zero-blur shadows.

### Shadow Vocabulary
- **Panel Lift** (`box-shadow: 0 1px 2px rgba(0,0,0,0.4), 0 8px 24px -12px rgba(0,0,0,0.6)`):
  Cards and the brand mark. Soft, diffuse, ambient — never a colored glow.

### Named Rules
**The Tonal-First Rule.** Separation comes from the concrete ramp and hairlines
before it comes from shadow. Reach for a lighter surface tone before a heavier
shadow.

## Shapes

Rounded, calm geometry on a four-step scale: **md (12px)** on cards, the nav
tray, and the brand mark; **sm (8px)** on controls, badges, and inputs; **xs
(4px)** on the smallest marks (tape dots, segment tabs, the error dot); and full
**pills (999px)** for the history tape strip. Borders are always 1px seam
hairlines. The recurring silhouette is a short strip of route tape — a rounded
pill used as the discipline marker down the left of each history row.

## Components

### Buttons
- **Shape:** 8px radius.
- **Outcome log buttons (primary):** A 2×2 grid replacing a single "Log"
  button: Flash and Send on top, Repeat and Attempt below. One tap saves the
  climb with that outcome. Quiet concrete controls in the discipline picker's
  language: Panel-Hi fill, Strong Seam hairline, chalk Archivo 600 label, and a
  22px tile in **its outcome mark in the active discipline's tape**, icon centered
  (see Outcome Marks). 52px min height. Hover tints the fill and hairline
  toward the tape. While saving, all four disable and the pressed one reads
  "Logging…".
- **Hover / Focus:** a 2px steel focus-visible ring. Active: a 1px downward
  nudge. Disabled: 55% opacity.
- **Start session:** the play to End session's stop, and the only action on
  the Log page between sessions. Full width, 52px tall (60px with a 1.15rem
  label on the Idle Log page, where it is the focal point), solid **Chalk** with
  near-black Archivo 700 text and a rounded "play" triangle (12×14, optically
  matched to the stop square). Not green (teal is Sport's tape) and not steel
  (inert chrome). A faint top-light plus the soft drop; hover
  `brightness(1.04)`, active nudge, 55% disabled like the primary button.
- **End session:** the stop control, at the right of the Session Strip (the thumb side).
  Warning Red worn matte, like a grade badge: a 13% red tint on Concrete
  Well, a 45% red hairline, red Archivo 700 text, and a 10px rounded-square
  "stop" mark (the tape-dot's shape). 44px tall. Hover brightens the hairline
  and deepens the tint to at most 16% (deeper drops the label under 4.5:1);
  active, focus and disabled follow the primary button. Deliberately never
  solid, so it never outshouts the log buttons. Reads "Discard session" when
  there are no climbs. Its accessible name is always the full phrase, even
  when a narrow strip shortens the visible label.

### Idle Log Page
- The Log page between sessions has no card. Start session stands directly on
  the wall at the vertical center of the free height (a `1fr auto 1fr` grid
  that fills the page), in a centered column at most 420px wide.
- Above it, centered: today's date (Archivo 600, Chalk Dim), then the rest
  since the last session as a large Archivo 800 figure ("3 days", "1 day",
  "Today"), with a Chalk Dim line beneath it ("since your last session" / "was
  your last session"). Rest is counted in local calendar days.
- Below it: the last session as one link. It has a mono label row ("Last session ·
  Mon, Sep 28", with the year only when it isn't the current year, and a stroked
  chevron) over a seam, then one Session-Stats-style row per discipline (tape strip,
  discipline, climb count, TOP grade badge). After that comes this month's
  totals: a mono month-name label over a seam, then Sessions · Climbs · On the
  wall in the Session Strip's readout style.
- Empty states: with no past session, only the date and the button show. The
  month block is hidden until the month has an ended session, so it never
  shows a row of zeros.

### Session Strip (signature)
- The header band of the log card during a session, so the readouts and the
  form read as one object. It runs edge to edge across the card's top as a
  recessed Concrete Well band with a seam below it: four readouts across the
  width, then End session at the right, where a right thumb reaches it. Its
  padding (0.35rem) hugs the 44px button, so the band is barely taller than it
  and the button's 8px corners sit concentric in the card's 12px.
- The readouts: **Climbs** (the session's total across all disciplines, which
  is the only count on the Log page) and then the clocks read between climbs to
  time the next one: **Elapsed** (the session's running total), **Avg rest** (the mean time
  between climbs) and **Rest** (the time since the last climb). "Rest" is the
  climber's own word for the time between climbs, and Avg rest beside it makes
  "usual rest vs. this rest" the comparison. Each is a mono uppercase label
  (0.6rem, Chalk Dim) over a mono tabular figure (1.1rem, Chalk; Elapsed in
  700, the others 500). They sit four abreast with no dividers, each growing
  to share the width.
- Every readout is always present. Climbs starts at 0. A clock with nothing to
  time yet (no climb, or one climb for Avg rest) shows an em dash in Chalk
  Faint, so the first climbs fill them in without moving anything.
- The strip adapts to its own width (container queries), not the viewport's.
  Under 360px (any phone) the figures drop to 1rem, the readouts close up
  (0.3rem sides), the labels' tracking tightens and the button reads just
  "End" / "Discard". Under 290px (320px phones) the button is only its stop
  mark, a 44px square, and the figures drop to 0.9rem, so a long session
  ("40 · 2:14:09 · 4:12 · 18:40") still fits with clear gaps.

### Chips
- **Grade badge:** The grade in the discipline's tape color on a faint tint of
  that color (`color-mix(tape 14%, wall-2)`) with a 30% tape-color hairline,
  8px radius, tabular figures. Right-aligned in each history row.
- **Scale tag:** A tiny uppercase mono tag ("V-SCALE" / "YDS") in chalk-faint.

### Cards / Containers
- **Corner Style:** 12px radius.
- **Background:** Concrete Panel (#212527) on the wall ground.
- **Shadow Strategy:** Panel Lift (see Elevation).
- **Border:** 1px seam hairline.
- **Internal Padding:** 1.35rem 1.25rem.

### Inputs / Fields
- **Style:** Concrete Well (#1c1f20) background, 1px seam hairline, 8px radius,
  chalk text; `color-scheme: dark` so the native datetime picker matches.
- **Hover:** border shifts to Strong Seam. **Focus:** 2px steel ring.

### Discipline Picker (signature)
- Three coded options in an equal 3-column grid (a column never shrinks below
  its label, so on phones Bouldering keeps its natural width; below 360px the
  columns size to their labels with tighter spacing, so nothing spills or
  truncates). Each shows a rounded tape dot in
  its discipline color plus the label. Unselected: Concrete Well, chalk-dim.
  Selected: a faint tint of its tape color, that-color hairline, chalk text, and
  a soft ring around the dot. It is the app's primary control and its main use of
  color.

### History Row (signature)
- A grid of [outcome tile | discipline + time · outcome | grade badge | remove].
  The **outcome tile** is a 22px square of its discipline's tape carrying the
  climb's **outcome icon** (an empty outline for an attempt). It is the
  route-tape marker, not a generic accent border. The outcome is also named in
  mono after the time (`14:02 · FLASH`). Rows divide with 1px
  hairlines.
- **Removal is pointer-dependent.** On a fine pointer the row carries an inline
  "Remove" text link (chalk-faint, underline surfacing in Warning Red on hover).
  On a coarse pointer that link is hidden and the affordance becomes a **swipe**:
  the opaque row surface slides left over 88px of travel to uncover a Warning Red
  delete panel beneath it. Past halfway snaps open, short of it snaps shut.
- **Deletion is immediate, then reversible.** The row is not soft-deleted; it is
  replaced in place by a quiet "Deleted · Undo" line for 5 seconds, and Undo
  re-logs the climb. The Undo link is **steel**, not a tape color — it is UI
  chrome, not a discipline (per the Tape Code Rule).

### So Far (Log page, during a session)
- The second of the Log page's two panels, under the log card: one untitled
  card (accessible name "Session so far") holding the session record, divided
  by seams. It has no heading or total, because the Session Strip above
  carries the climb count.
- **Pyramid** and **Climbs:** the session pyramid
  and the session's climbs (newest first, History Rows showing the time only)
  for the picked discipline. The labels don't name the discipline, because the
  picker's selected option above already does. Switching the picker shows another discipline's
  climbs, so every climb stays reachable. A discipline not yet climbed shows
  just "No sport climbs yet." The list stays mounted when the last climb is
  removed, so its Undo survives, and its Undo rows follow the same filter.
- Section labels are mono 0.68rem in Chalk Dim, quiet signage over each section.
  With no climbs the card holds only "No climbs yet — log your first one
  above."

### Session Stats
- A card on a past session's page, titled "Stats" in widget-title signage. It
  shows **one discipline at a time**, because grades only compare within a
  discipline. A tape picker sits at the top of the card and opens on the
  latest climb's discipline.
- Content: a History-Row-style line (tape strip, discipline, climb count, and a
  mono "TOP" label before the grade badge). Then, below a seam, a "Pyramid"
  subtitle and the Stats page's pyramid over just this session, without its own
  discipline switcher. A discipline with no climbs reads "No sport climbs this
  session." The card is hidden until the session has a climb.

### Navigation
- A concrete tray (Well background, 1px hairline, 12px radius) holding pill tabs.
  Default: chalk-dim, transparent border. Hover: chalk on Concrete Panel. Active:
  a carved, raised panel — Panel-Hi fill, Strong Seam border, a faint chalk
  top-light edge and a soft ambient drop, so depth alone marks the current view
  (no accent line; separation is tonal, per the Tonal-First Rule). On mobile the
  tabs stretch to fill the tray; on desktop they shrink to content.

### Named Rules
**The Coded Action Rule.** The selected discipline states and the log buttons'
tiles wear the active discipline's tape color (the tiles in their outcome
marks), so the interface always confirms *which* discipline you're logging in
the color itself — without the buttons themselves turning into color fields.

## Do's and Don'ts

### Do:
- **Do** code every discipline with its fixed tape color (amber / teal / slate)
  consistently across dots, badges, tape strips, buttons, and chart series.
- **Do** keep grades and numbers crisp, high-contrast, and tabular — legible in a
  bright gym at arm's length. Chalk texture stays atmosphere; data stays sharp.
- **Do** keep the log buttons concrete, with a small swatch in the active
  discipline's outcome mark.
- **Do** encode outcome as solid tape or an empty outline, with the bolt,
  check, or again icon in the middle of an ascent, and always name it in text
  too.
- **Do** reserve monospace for labels, timestamps, and scale tags.
- **Do** keep tap targets large and the log form the front door.

### Don't:
- **Don't** introduce neon, glowing, or high-luminance accents; stay matte.
- **Don't** use a tape color for anything other than its discipline.
- **Don't** give outcomes their own hues; a teal "send" would read as Sport.
- **Don't** fade, tint, or stripe the tape by outcome; it muddies the color code.
- **Don't** add a light theme — the dark concrete world is committed.
- **Don't** put an eyebrow/kicker label above a heading; headings carry their own
  weight (mono uppercase is for control labels and data only).
- **Don't** set prose in monospace or use it as a "technical" costume.
