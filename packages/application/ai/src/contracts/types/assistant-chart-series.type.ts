/**
 * Stackra file contract:
 * Purpose: `AssistantChartSeries`, one series of a `AssistantChartPart`: the row field it plots and its label.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
/** One series of a chart part. */
export interface AssistantChartSeries {
  /** The row field the series plots. */
  readonly field: string;

  /** The series name in the legend. */
  readonly label: string;
}
