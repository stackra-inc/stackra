/**
 * Stackra file contract:
 * Purpose: `RETRY_DAYS_PATTERN`, the shape of the dunning retry days setting: whole days (1 to 365) separated by
 *          commas or spaces, or empty for no retries.
 * Boundary: a constant only; `subscriptionRulesOf` also checks the days ascend.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */

/** Whole days, comma or space separated. */
export const RETRY_DAYS_PATTERN = /^\s*(?:\d{1,3}(?:\s*[,\s]\s*\d{1,3})*)?\s*$/u;
