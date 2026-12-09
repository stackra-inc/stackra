/**
 * Stackra file contract:
 * Purpose: `AssistantPartData`, each `AssistantPartKind` to the data its part carries.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantAnswerPart } from "#contracts/types/assistant-answer-part.type";
import type { AssistantArtifactPart } from "#contracts/types/assistant-artifact-part.type";
import type { AssistantChartPart } from "#contracts/types/assistant-chart-part.type";
import type { AssistantFormPart } from "#contracts/types/assistant-form-part.type";
import type { AssistantKpiPart } from "#contracts/types/assistant-kpi-part.type";
import type { AssistantQuestionPart } from "#contracts/types/assistant-question-part.type";
import type { AssistantReportPart } from "#contracts/types/assistant-report-part.type";
import type { AssistantSuggestionsPart } from "#contracts/types/assistant-suggestions-part.type";
import type { AssistantTablePart } from "#contracts/types/assistant-table-part.type";
import type { AssistantWidgetRefPart } from "#contracts/types/assistant-widget-ref-part.type";

/** The data of each assistant part kind; its keys are exactly `AssistantPartKind`. */
export interface AssistantPartData {
  /** A table the renderer draws. */
  readonly table: AssistantTablePart;

  /** A chart the renderer draws. */
  readonly chart: AssistantChartPart;

  /** Key figures to show. */
  readonly kpi: AssistantKpiPart;

  /** A prefilled action form. */
  readonly form: AssistantFormPart;

  /** A question for the user. */
  readonly question: AssistantQuestionPart;

  /** A report the renderer draws. */
  readonly report: AssistantReportPart;

  /** A saved artifact. */
  readonly artifact: AssistantArtifactPart;

  /** A placed widget. */
  readonly widget_ref: AssistantWidgetRefPart;

  /** Follow-up suggestions to offer. */
  readonly suggestions: AssistantSuggestionsPart;

  /** An answer to a question. */
  readonly answer: AssistantAnswerPart;
}
