/**
 * Stackra file contract:
 * Purpose: `AssistantReportPart`, the data of a `data-assistant-report` part: a titled report of sections.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantReportSection } from "#contracts/types/assistant-report-section.type";

/** A report in a chat turn. */
export interface AssistantReportPart {
  /** The report's title. */
  readonly title: string;

  /** The sections, in order. */
  readonly sections: readonly AssistantReportSection[];
}
