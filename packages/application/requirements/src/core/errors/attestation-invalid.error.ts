/**
 * Stackra file contract:
 * Purpose: `AttestationInvalidError`, the refusal of an attested answer that does not fit the requirement's answer
 *          kind (an empty text, a URL that is not `https:`, a confirmation that is not `yes`).
 * Boundary: a refusal (422); it carries the reason code of `checkAnswer` (`answerCode`), never the answer itself.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("attested by the member with a recorded answer").
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Codes: `answer_empty`, `answer_too_long`, `url_invalid`, `confirm_required`.
 *
 * @example
 * throw AttestationInvalidError.create({ requirementId, answerCode: "url_invalid" });
 */
export class AttestationInvalidError extends Refusal({
  kind: ErrorKind.Validation,
  retryable: false,
}) {
  /** The catalogue id of the requirement the move was asked for. */
  requirementId!: string;

  /** Why the answer is refused (the `checkAnswer` code). */
  answerCode!: string;
}
