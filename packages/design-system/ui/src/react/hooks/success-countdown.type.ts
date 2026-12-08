/**
 * Stackra file contract:
 * Purpose: `SuccessCountdown`, what `useSuccessCountdown` returns: the seconds left, whether it is running, and the
 *          function that stops it for good.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */

/** A finished step's countdown. */
export interface SuccessCountdown {
  /** The whole seconds left. */
  readonly remaining: number;
  /** True while the countdown runs: it may close the step, and was not stopped. */
  readonly isRunning: boolean;
  /** Stops the countdown for good: Keep open, or any press or key in the step. */
  readonly stop: () => void;
}
