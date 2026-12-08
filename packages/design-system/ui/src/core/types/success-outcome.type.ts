/**
 * Stackra file contract:
 * Purpose: `SuccessOutcome`, how a finished step went: `done` (nothing failed), `partial` (some records failed and
 *          some went through) or `failed` (nothing went through).
 * Boundary: a type only; `successOutcomeOf` works it out and `SUCCESS_OUTCOME_LOOK` gives each its icon and tone.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */

/** How a finished step went. */
export type SuccessOutcome = "done" | "partial" | "failed";
