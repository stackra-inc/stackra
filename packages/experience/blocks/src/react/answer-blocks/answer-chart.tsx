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

import { answerChartOf } from "#core/functions/answer-chart-of.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";

/** A chart of a few series. */
export function AnswerChart(props: AnswerBlockProps<"answer.chart">): ReactElement {
  const { kind, x, unit } = props;
  const { data, lines, label, points } = answerChartOf(props);
  let chart: ReactElement;
  if (kind === "scatter") {
    // A scatter plots each point at its place on the axis, one group per series.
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
