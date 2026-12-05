/**
 * Stackra file contract:
 * Purpose: `NativeAnswerChart`, the phone's `answer.chart`: a bar, line, area, pie, donut or scatter chart of the answer's series.
 * Boundary: a document block; the data comes from `answerChartOf`, shared with the web, so a gap stays a gap on both.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import {
  AreaChart,
  BarChart,
  DonutChart,
  LineChart,
  PieChart,
  ScatterChart,
} from "@stackra/ui/native";
import type { ReactElement } from "react";

import { answerChartOf } from "#core/functions/answer-chart-of.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";

/** A chart of the answer's series, on a phone. */
export function NativeAnswerChart(props: AnswerBlockProps<"answer.chart">): ReactElement {
  const { kind, x, unit } = props;
  const { data, lines, label, points } = answerChartOf(props);
  if (kind === "scatter")
    return (
      <ScatterChart
        label={label}
        data={points as never}
        series={[{ key: "y", label }]}
        xKey="at"
        yKey="y"
        groupKey="group"
        xLabel={x}
        yLabel={unit ?? x}
      />
    );
  if (kind === "pie" || kind === "donut") {
    const Round = kind === "pie" ? PieChart : DonutChart;
    return (
      <Round
        label={label}
        data={data as never}
        series={lines.slice(0, 1)}
        nameKey="x"
        valueKey={lines[0]?.key ?? "s0"}
      />
    );
  }
  const Cartesian = { bar: BarChart, line: LineChart, area: AreaChart }[kind];
  return <Cartesian label={label} data={data as never} series={lines} xKey="x" />;
}
