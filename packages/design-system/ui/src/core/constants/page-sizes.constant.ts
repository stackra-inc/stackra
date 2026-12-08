/**
 * Stackra file contract:
 * Purpose: `PAGE_SIZES`, the rows per page a list offers when it remembers each person's choice: 10, 20, 50 and 100.
 * Boundary: data only; `DEFAULT_PAGE_SIZE` is the one a list starts on when nothing is remembered.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08).
 */

/** The rows per page a list offers, smallest first. */
export const PAGE_SIZES = Object.freeze([10, 20, 50, 100] as const);
