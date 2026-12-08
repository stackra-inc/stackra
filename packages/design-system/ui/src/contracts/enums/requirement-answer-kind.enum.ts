/**
 * Stackra file contract:
 * Purpose: the kind of answer an attested requirement asks for: `confirm` (a yes the member ticks), `text` (a short
 *          free answer, such as a D-U-N-S number) or `url` (a web address, such as the privacy policy's).
 * Boundary: the values only; the RequirementAttestForm draws a switch, a text field or a URL field for each and
 *           validates the URL before it submits. The server validates again.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0545; STA-3735.
 */

/** The kinds of attested answer. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the kinds carry no labels.
export const RequirementAnswerKind = Object.freeze(["confirm", "text", "url"] as const);

/** One kind of attested answer. */
export type RequirementAnswerKind = (typeof RequirementAnswerKind)[number];
