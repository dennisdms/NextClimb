/**
 * Shared chart styling. Values are CSS custom properties defined in globals.css,
 * so charts follow the app's light/dark theme automatically (SVG presentation
 * attributes resolve `var(...)` the same as any other element). Keeping them in
 * one place means every chart view reads consistently.
 */
export const chartColors = {
  series: "var(--accent)",
  grid: "var(--border)",
  axis: "var(--muted)",
} as const;

/** Default plot height (px) shared across the chart views. */
export const CHART_HEIGHT = 320;

/** Axis tick styling reused by every chart's `<XAxis>` / `<YAxis>`. */
export const axisTick = { fill: chartColors.axis, fontSize: 12 } as const;

/**
 * Themed Recharts `<Tooltip>` styling — the default is a hard-coded white box
 * that is unreadable in dark mode. Spread onto every chart's tooltip.
 */
export const tooltipStyle = {
  contentStyle: {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    color: "var(--text)",
  },
  labelStyle: { color: "var(--muted)" },
  itemStyle: { color: "var(--text)" },
  cursor: { fill: "var(--border)", opacity: 0.3 },
} as const;
