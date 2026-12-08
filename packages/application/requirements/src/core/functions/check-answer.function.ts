/**
 * Stackra file contract:
 * Purpose: `checkAnswer(kind, raw)`, the validation of an attested answer against its kind, returning the answer as it
 *          is recorded (trimmed; `yes` for a confirmation) or the reason it is refused.
 * Boundary: pure. A confirmation accepts `yes` or `true` (any case); text is one to 500 characters after trimming; a
 *           URL is an absolute `https:` URL of at most 500 characters.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("attested by the member with a recorded answer").
 */
import type { AttestationAnswerKind } from "#contracts/enums/attestation-answer-kind.enum";

/** The longest answer recorded. */
const MAX_ANSWER = 500;

/**
 * Valid answers come back normalised.
 *
 * @example
 * checkAnswer("url", " https://acme.example/privacy "); // { ok: true, answer: "https://acme.example/privacy" }
 * checkAnswer("confirm", "no"); // { ok: false, code: "confirm_required" }
 */
export function checkAnswer(
  kind: AttestationAnswerKind,
  raw: string,
): { readonly ok: true; readonly answer: string } | { readonly ok: false; readonly code: string } {
  const answer = raw.trim();
  if (kind === "confirm") {
    return ["yes", "true"].includes(answer.toLowerCase())
      ? { ok: true, answer: "yes" }
      : { ok: false, code: "confirm_required" };
  }
  if (answer.length === 0) return { ok: false, code: "answer_empty" };
  if (answer.length > MAX_ANSWER) return { ok: false, code: "answer_too_long" };
  if (kind === "url") {
    if (!URL.canParse(answer) || new URL(answer).protocol !== "https:") {
      return { ok: false, code: "url_invalid" };
    }
  }
  return { ok: true, answer };
}
