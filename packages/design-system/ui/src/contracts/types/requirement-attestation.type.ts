/**
 * Stackra file contract:
 * Purpose: `RequirementAttestation`, what an attested requirement asks the member: the question and the kind of answer
 *          (a confirmation, a short text or a URL).
 * Boundary: types only; the RequirementAttestForm draws the question with the matching field.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); STA-3735.
 */
import type { RequirementAnswerKind } from "#contracts/enums/requirement-answer-kind.enum";
import type { LocalizedText } from "#contracts/types/localized-text.type";

/** The question an attested requirement asks. */
export interface RequirementAttestation {
  /** The question per locale, for example "Is your organisation enrolled in the Apple Developer Program?". */
  readonly question: LocalizedText;
  /** The kind of answer: `confirm`, `text` or `url`. */
  readonly answerKind: RequirementAnswerKind;
}
