/**
 * Stackra file contract:
 * Purpose: `successCloseSecondsOf(requested)`, the countdown a finished step starts with: the default 10 seconds when
 *          nothing is asked, whole seconds when a length is, and 0 (the step stays open) for 0, a negative number or
 *          anything that is not a number.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08: configurable, 10 s by default).
 */
import { SUCCESS_CLOSE_SECONDS } from "#core/constants/success-close-seconds.constant";

/**
 * The countdown length in whole seconds; 0 means the step never closes itself.
 *
 * @param requested - the caller's length, if any.
 * @returns the seconds to count down from.
 * @example
 * successCloseSecondsOf(undefined); // 10
 * successCloseSecondsOf(4.6); // 5
 * successCloseSecondsOf(0); // 0
 */
export function successCloseSecondsOf(requested: number | undefined): number {
  if (requested === undefined) return SUCCESS_CLOSE_SECONDS;
  if (!Number.isFinite(requested) || requested <= 0) return 0;
  return Math.max(1, Math.round(requested));
}
