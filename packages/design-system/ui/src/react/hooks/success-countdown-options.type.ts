/**
 * Stackra file contract:
 * Purpose: `SuccessCountdownOptions`, what `useSuccessCountdown` takes: the length, whether the step may close itself
 *          at all, how to tell the step is in view, and what closes it.
 * Boundary: a type only; each runtime passes its own `isVisible` (the tab's visibility on web, the app state on native).
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */

/** What `useSuccessCountdown` takes. */
export interface SuccessCountdownOptions {
  /** The seconds to count down from; 0 never starts. */
  readonly seconds: number;
  /** False while the step may not close itself: something failed, or there is no `onFinish`. */
  readonly canClose: boolean;
  /** Whether the person can see the step now; read once a second, and a hidden second does not count. */
  readonly isVisible: () => boolean;
  /** Closes the step; called once, when the countdown reaches zero. */
  readonly onFinish: (() => void) | undefined;
}
