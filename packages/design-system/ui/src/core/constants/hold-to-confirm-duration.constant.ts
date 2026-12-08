/**
 * Stackra file contract:
 * Purpose: `HOLD_TO_CONFIRM_DURATION`, how long, in milliseconds, the hold button of a HoldConfirmDialog is held before
 *          an action that cannot be undone runs. The button fills from its start edge over the same time.
 * Boundary: data only; the web and native HoldConfirmDialog read it. A caller's own `holdDuration` wins. It is a
 *           threshold the person must meet, not motion, so it is not a theme timing.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same timing on web and native); STA-3049 (type the name and hold,
 *          owner approval 2026-12-08).
 */

/** A second and a half: long enough to be deliberate, short enough not to feel stuck. */
export const HOLD_TO_CONFIRM_DURATION = 1500;
