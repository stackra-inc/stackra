/**
 * Stackra file contract:
 * Purpose: `SUCCESS_CLOSE_SECONDS`, how long a finished step with no failures waits before it closes itself when its
 *          caller sets nothing: 10 seconds.
 * Boundary: data only.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08: the countdown defaults to 10 s).
 */

/** The default countdown of a finished step, in seconds. */
export const SUCCESS_CLOSE_SECONDS = 10;
