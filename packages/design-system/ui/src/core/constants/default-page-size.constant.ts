/**
 * Stackra file contract:
 * Purpose: `DEFAULT_PAGE_SIZE`, the rows per page a list that remembers each person's choice starts on when the person
 *          has chosen nothing yet and the list's engine starts on a size it does not offer: 20.
 * Boundary: data only; one of `PAGE_SIZES`.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08).
 */

/** The rows per page before a person chooses. */
export const DEFAULT_PAGE_SIZE = 20;
