/**
 * Stackra file contract:
 * Purpose: `AssistantKpiPart`, the data of a `data-assistant-kpi` part: a band of key figures.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantKpiMetric } from "#contracts/types/assistant-kpi-metric.type";

/** Key figures in a chat turn. */
export interface AssistantKpiPart {
  /** The figures, in order. */
  readonly metrics: readonly AssistantKpiMetric[];
}
