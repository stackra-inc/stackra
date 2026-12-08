/**
 * Stackra file contract:
 * Purpose: `successCountdownTick(remaining, isVisible)`, one second of a finished step's countdown: it holds while the
 *          page or app is hidden and never goes below zero.
 * Boundary: pure; the caller's timer calls it once a second.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08: the countdown pauses while the tab is hidden).
 */

/**
 * The seconds left after one more second.
 *
 * @param remaining - the seconds left now.
 * @param isVisible - whether the person can see the step (the tab or app is in front).
 * @returns `remaining` less one while visible, never below 0; `remaining` itself while hidden.
 * @example
 * successCountdownTick(3, true); // 2
 * successCountdownTick(3, false); // 3
 */
export function successCountdownTick(remaining: number, isVisible: boolean): number {
  return isVisible ? Math.max(0, remaining - 1) : remaining;
}
