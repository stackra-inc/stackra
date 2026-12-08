/**
 * Stackra file contract:
 * Purpose: `SuccessCounts`, what a finished step did, counted: records created, updated, skipped and failed.
 * Boundary: a type only; a step gives the counts its action has and leaves the rest out.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */

/** The counts of a finished step. */
export interface SuccessCounts {
  /** Records the step created. */
  readonly created?: number | undefined;
  /** Records the step changed. */
  readonly updated?: number | undefined;
  /** Records the step left as they were on purpose (duplicates, nothing to change). */
  readonly skipped?: number | undefined;
  /** Records the step could not process; any number above 0 keeps the step open. */
  readonly failed?: number | undefined;
}
