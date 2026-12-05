/**
 * Stackra file contract:
 * Purpose: `AnswerChart`, the web renderer of `answer.chart`: the series as `@stackra/ui`'s bar, line, area, pie,
 *          donut or scatter chart, labelled by its axis.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). An unresolved point draws as no value, never as the reference.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import {
  AreaChart,
  BarChart,
  DonutChart,
  LineChart,
  PieChart,
  ScatterChart,
} from "@stackra/ui/react";
import type { ReactElement } from "react";

import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";

/** A point's number, or `null` when it is not one. */
const pointOf = (value: unknown): number | null => (typeof value === "number" ? value : null);

/** A chart of a few series. */
export function AnswerChart({
  kind,
  x,
  categories,
  series,
  unit,
}: AnswerBlockProps<"answer.chart">): ReactElement {
  const length = Math.max(...series.map((line) => line.points.length));
  const names = categories ?? Array.from({ length }, (_, index) => String(index + 1));
  const keys = series.map((_, index) => `s${index}`);
  const data = names.map((name, at) => ({
    x: name,
    ...Object.fromEntries(series.map((line, index) => [keys[index], pointOf(line.points[at])])),
  }));
  const lines = series.map((line, index) => ({
    key: keys[index] ?? `s${index}`,
    label: line.label,
  }));
  const label = unit === undefined ? x : `${x} (${unit})`;
  let chart: ReactElement;
  if (kind === "scatter") {
    // A scatter plots each point at its place on the axis, one group per series.
    const points = series.flatMap((line) =>
      line.points.map((point, at) => ({ at: at + 1, y: pointOf(point), group: line.label })),
    );
    chart = (
      <ScatterChart
        label={label}
        data={points}
        series={[{ key: "y", label }]}
        xKey="at"
        yKey="y"
        groupKey="group"
        xLabel={x}
        yLabel={unit ?? x}
      />
    );
  } else if (kind === "pie" || kind === "donut") {
    const Round = kind === "pie" ? PieChart : DonutChart;
    chart = (
      <Round
        label={label}
        data={data}
        series={lines.slice(0, 1)}
        nameKey="x"
        valueKey={lines[0]?.key ?? "s0"}
      />
    );
  } else {
    const Cartesian = { bar: BarChart, line: LineChart, area: AreaChart }[kind];
    chart = <Cartesian label={label} data={data} series={lines} xKey="x" />;
  }
  return (
    <div data-slot="answer-chart" data-kind={kind}>
      {chart}
    </div>
  );
}
