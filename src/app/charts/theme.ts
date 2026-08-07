/**
 * Shared chart styling. Values are CSS custom properties defined in globals.css,
 * so charts follow the app's theme automatically (SVG presentation attributes
 * resolve `var(...)` the same as any other element). Keeping them in one place
 * means every chart view reads consistently.
 */
import type { Discipline } from "@/domain/discipline";

export const chartColors = {
  series: "var(--accent)",
  grid: "var(--line)",
  axis: "var(--chalk-dim)",
} as const;

/**
 * The route-tape color for a discipline, as a CSS custom property reference — so
 * a discipline's series matches the color that codes it everywhere else, whether
 * it's the sole line of the max-grade view or one band of the stacked volume bars.
 */
export function disciplineColor(discipline: Discipline): string {
  return `var(--tape-${discipline})`;
}

/** Default plot height (px) shared across the chart views. */
export const CHART_HEIGHT = 320;

/** Axis tick styling reused by every chart's `<XAxis>` / `<YAxis>`. */
export const axisTick = {
  fill: chartColors.axis,
  fontSize: 11,
  fontFamily: "var(--font-mono)",
} as const;

/**
 * Themed Recharts `<Tooltip>` styling — the default is a hard-coded white box
 * that is unreadable on the dark concrete ground. Spread onto every tooltip.
 */
export const tooltipStyle = {
  contentStyle: {
    background: "var(--panel-hi)",
    border: "1px solid var(--line-strong)",
    borderRadius: 8,
    color: "var(--chalk)",
    boxShadow: "0 8px 24px -12px rgba(0,0,0,0.7)",
  },
  labelStyle: { color: "var(--chalk-dim)" },
  itemStyle: { color: "var(--chalk)" },
  cursor: { fill: "var(--chalk)", opacity: 0.06 },
} as const;
