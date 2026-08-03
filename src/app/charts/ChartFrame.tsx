"use client";

import type { ReactElement } from "react";
import { ResponsiveContainer } from "recharts";
import { CHART_HEIGHT } from "./theme";

/**
 * The reusable chart wrapper every chart view renders through (introduced in
 * ticket 02, reused by 03 and 04). It owns the two concerns common to all of
 * them: sizing the plot responsively to its container, and short-circuiting to a
 * friendly message when there is nothing to show — so an empty dataset never
 * renders a blank or broken chart. The single child is a Recharts chart element.
 */
export function ChartFrame({
  isEmpty,
  emptyMessage,
  height = CHART_HEIGHT,
  children,
}: {
  isEmpty: boolean;
  emptyMessage: string;
  height?: number;
  children: ReactElement;
}) {
  if (isEmpty) {
    return <p className="chart-empty">{emptyMessage}</p>;
  }
  return (
    <div className="chart-frame" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}
