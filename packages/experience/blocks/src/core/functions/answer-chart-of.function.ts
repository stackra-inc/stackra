/**
 * Stackra file contract:
 * Purpose: `answerChartOf(block)`, an `answer.chart` block as the chart parts take it: one row per category with a key
 *          per series (`s0`, `s1`…), the series list, the axis label with its unit, and for a scatter one point per
 *          value grouped by series.
 * Boundary: pure; the web and native `AnswerChart` both call it. A value that is not a number (an unresolved ref) is a
 *           gap (`null`), never a zero.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 21: the `answer.chart` block).
 */
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";

/** A number, or a gap for anything else. */
const pointOf = (value: unknown): number | null => (typeof value === "number" ? value : null);

/**
 * The chart data of an answer chart.
 *
 * @param block - the block's checked props.
 * @returns rows, series, the axis label and the scatter points.
 * @example
 * answerChartOf({ kind: "bar", x: "Month", series: [{ label: "Sales", points: [1, 2] }] }).data;
 * // [{ x: "1", s0: 1 }, { x: "2", s0: 2 }]
 */
export function answerChartOf({ x, categories, series, unit }: AnswerBlockProps<"answer.chart">): {
  readonly data: readonly Record<string, string | number | null>[];
  readonly lines: readonly { readonly key: string; readonly label: string }[];
  readonly label: string;
  readonly points: readonly {
    readonly at: number;
    readonly y: number | null;
    readonly group: string;
  }[];
} {
  const length = Math.max(...series.map((line) => line.points.length));
  const names = categories ?? Array.from({ length }, (_, index) => String(index + 1));
  const lines = series.map((line, index) => ({ key: `s${index}`, label: line.label }));
  return {
    data: names.map((name, at) => ({
      x: name,
      ...Object.fromEntries(series.map((line, index) => [`s${index}`, pointOf(line.points[at])])),
    })),
    lines,
    label: unit === undefined ? x : `${x} (${unit})`,
    points: series.flatMap((line) =>
      line.points.map((point, at) => ({ at: at + 1, y: pointOf(point), group: line.label })),
    ),
  };
}
