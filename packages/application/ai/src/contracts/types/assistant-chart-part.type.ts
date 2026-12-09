/**
 * Stackra file contract:
 * Purpose: `AssistantChartPart`, the data of a `data-assistant-chart` part: the chart kind, its series, the x field and
 *          the rows.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantChartKind } from "#contracts/enums/assistant-chart-kind.enum";
import type { AssistantChartCell } from "#contracts/types/assistant-chart-cell.type";
import type { AssistantChartSeries } from "#contracts/types/assistant-chart-series.type";

/** A chart in a chat turn. */
export interface AssistantChartPart {
  /** The chart to draw. */
  readonly kind: AssistantChartKind;

  /** The plotted series, in legend order. */
  readonly series: readonly AssistantChartSeries[];

  /** The row field on the x axis (or the category of a pie). */
  readonly x: string;

  /** The rows, each keyed by field. */
  readonly rows: readonly Readonly<Record<string, AssistantChartCell>>[];
}
