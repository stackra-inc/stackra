/**
 * Stackra file contract:
 * Purpose: `AttestationAnswerKind`, the shape of the answer an attested requirement asks for: a confirmation, free
 *          text (a D-U-N-S number, a legal name) or a URL (a privacy policy, a support page).
 * Boundary: codes only; `checkAnswer` (`#core/functions/check-answer.function`) validates an answer against its kind.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("attested by the member with a recorded answer").
 */
import { Enum } from "@stackra/contracts";

/**
 * The catalogue names one per attested requirement; the attest form picks its input from it.
 *
 * @example
 * checkAnswer(AttestationAnswerKind.Url, "https://example.com/privacy"); // null: valid
 */
export const AttestationAnswerKind = Enum.of({
  /** A yes: the member confirms the statement in the question; the recorded answer is `yes`. */
  Confirm: ["confirm", {}],
  /** Free text, trimmed, one to 500 characters. */
  Text: ["text", {}],
  /** An absolute `https:` URL. */
  Url: ["url", {}],
});

/** One of the codes above. */
export type AttestationAnswerKind = Enum.Value<typeof AttestationAnswerKind>;
