/**
 * Stackra file contract:
 * Purpose: `AssistantKpiMetric`, one key figure of a `AssistantKpiPart`: its label, value, the previous period's value,
 *          its format and, for money, its currency.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantMetricFormat } from "#contracts/enums/assistant-metric-format.enum";

/** One key figure. */
export interface AssistantKpiMetric {
  /** What the figure is, for example "Revenue". */
  readonly label: string;

  /** The figure for the period. */
  readonly value: number;

  /** The previous period's figure, for the trend; null or left out when there is none. */
  readonly previous?: number | null | undefined;

  /** How the value is formatted. */
  readonly format: AssistantMetricFormat;

  /** The ISO 4217 code of a money figure. */
  readonly currency?: string | undefined;
}
