/**
 * Stackra file contract:
 * Purpose: `RequirementCheck`, how one requirement is proven done: an automatic check by its checker key, or the
 *          member's attestation with the question asked and the answer's shape.
 * Boundary: type only; the catalogue schema validates it. An automatic requirement is done only when its check passes;
 *           an attested one only once an answer is recorded.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("checks where possible … everything else is attested by the member with a recorded
 *                     answer").
 */
import type { AttestationAnswerKind } from "#contracts/enums/attestation-answer-kind.enum";
import type { LocalizedText } from "@stackra/contracts";

/**
 * Discriminated by `kind`.
 *
 * @example
 * const check: RequirementCheck = { kind: "automatic", checker: "store_connection", legalNameFrom: null };
 */
export type RequirementCheck =
  | {
      readonly kind: "automatic";
      /** The checker key (`RequirementChecker`); an unknown key fails with `checker_unknown`. */
      readonly checker: string;
      /** For `listing_names_member`: the attested requirement whose answer is the member's legal name. */
      readonly legalNameFrom: string | null;
    }
  | {
      readonly kind: "attested";
      /** The question the member answers. */
      readonly question: LocalizedText;
      /** The answer's shape, which picks the form's input and its validation. */
      readonly answerKind: AttestationAnswerKind;
    };
