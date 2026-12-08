/**
 * Stackra file contract:
 * Purpose: `ReasonProblem`, why a reason is refused: `required` (none was given) or `too-short` (fewer characters than
 *          the rule's `minLength`, after trimming).
 * Boundary: types only; `reasonProblemOf` decides it and the dialogs word it from the catalogue.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3049; WCAG 2.2 SC 3.3.1.
 */

/** Why a reason is refused. */
export type ReasonProblem = "required" | "too-short";
