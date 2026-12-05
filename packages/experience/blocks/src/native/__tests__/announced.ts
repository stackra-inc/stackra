/**
 * Stackra file contract:
 * Purpose: `ANNOUNCED`, every line the stand-in `announce` was handed, in order, for the native tests to read.
 * Boundary: test support only; the tests empty it after each case.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0305 (rules 10 to 13: one declaration per file); STA-3327.
 */

/** Every line handed to `announce`, in order. */
export const ANNOUNCED: string[] = [];
