/**
 * Stackra file contract:
 * Purpose: `AnswerDocumentProps`, the props of `AnswerDocument` in `answer-document.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 22).
 */
import type { BlocksPart } from "@stackra/ai/contracts";

/** Props of `AnswerDocument`. */
export interface AnswerDocumentProps {
  /** The answer document's nodes. */
  readonly blocks: BlocksPart["blocks"];
}
