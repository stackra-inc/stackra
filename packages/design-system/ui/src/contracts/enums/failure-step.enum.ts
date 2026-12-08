/**
 * Stackra file contract:
 * Purpose: `FailureStep`, the one next step a failure offers: `retry` (try again), `reload` (fetch it again, since it
 *          changed), `sign-in` (sign in again), `settings` (open the settings that fix it) and `none` (there is nothing
 *          the person can do, so no step is shown).
 * Boundary: the values only; each failure kind has one step (`failureOf`), and the app says what a step does through
 *           `onStep`, since only it knows its sign-in and settings.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3746 (one error list, owner approval 2026-12-08).
 */

/** The next steps, `none` last. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the steps carry no labels.
export const FailureStep = Object.freeze([
  "retry",
  "reload",
  "sign-in",
  "settings",
  "none",
] as const);

/** One next step. */
export type FailureStep = (typeof FailureStep)[number];
