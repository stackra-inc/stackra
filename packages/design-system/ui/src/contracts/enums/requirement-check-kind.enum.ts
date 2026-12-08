/**
 * Stackra file contract:
 * Purpose: how a store requirement is proved: `automatic` (the server checks it, for example a support URL that
 *          answers or a build that was uploaded) or `attested` (the member answers a question and the answer is kept).
 * Boundary: the values only; the steps drawer offers "Run check" for an automatic requirement and the attest form for
 *           an attested one.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0545; STA-3735.
 */

/** The ways a requirement is proved. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the kinds carry no labels.
export const RequirementCheckKind = Object.freeze(["automatic", "attested"] as const);

/** One way a requirement is proved. */
export type RequirementCheckKind = (typeof RequirementCheckKind)[number];
