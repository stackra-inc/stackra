/**
 * Stackra file contract:
 * Purpose: `PRESS_AGAIN_TIMEOUT`, how long, in milliseconds, a PressAgainButton stays armed after its first press
 *          before it turns back, so a stray second press much later never confirms.
 * Boundary: data only; the web and native PressAgainButton and CostButton read it. A caller's own `timeout` wins.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same timing on web and native); STA-3049 (press again within four
 *          seconds, owner approval 2026-12-08).
 */

/** Four seconds: long enough to read the armed label and press again, short enough that it is one decision. */
export const PRESS_AGAIN_TIMEOUT = 4000;
