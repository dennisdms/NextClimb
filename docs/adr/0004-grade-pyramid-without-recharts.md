# Grade pyramid rendered without Recharts

Every other chart view (max grade, volume, and the pyramid's first version) is a
Recharts component built through the shared `ChartFrame`. The grade pyramid now
renders as a **centered population pyramid** — one row per grade, hardest at the
top, each bar centered and mirrored about the column's midline, width proportional
to ascent count — using plain flex/SVG markup and CSS instead. The next grade to
aim for is the top row (`isTarget`), left empty apart from its grade label.

Why: a population (a.k.a. tornado/butterfly) pyramid is not a first-class shape in
any mainstream charting library, Recharts included. Every library reconstructs it
the same way — a horizontal bar chart with a category axis and a **negative-valued
mirror series** — which means a fake negative axis, hidden ticks, and fighting the
library's tooltip/layout for a shape that is, natively, just centered rectangles.
The hand-rolled version is ~40 lines, exact, and mobile-legible (static counts, no
hover dependency — this is a PWA). Adding a *second* charting dependency for one
page, next to the Recharts the other three views already use, was rejected as the
worst option: a new ~1MB dep buys no native primitive.

Consequences, accepted knowingly:

- **One view breaks the Recharts convention.** A reader will notice the pyramid
  page is different; this ADR is the answer to "why isn't it using Recharts?"
- **No Recharts tooltip.** Counts are printed on each bar instead, which is what
  we want at the gym anyway.
- **`ChartFrame` is bypassed** (its `ResponsiveContainer` is Recharts-specific);
  the empty state reuses the same `chart-empty` styling directly.

This is only weakly hard to reverse — the divergence is isolated to
`PyramidChart.tsx` and its CSS — but it is surprising without context, so it is
recorded here.
