/**
 * Stackra file contract:
 * Purpose: `SEARCH_STOPWORDS`, the words too common to carry a `design_search` match on their own ("on", "the"); they
 *          are dropped from a query unless nothing else is left.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** Words a search query drops. */
export const SEARCH_STOPWORDS: ReadonlySet<string> = new Set(
  (
    "a an and are as at be by can do for from has have how i if in is it its me my of on or our so that the their " +
    "them then this to up us use want we what when where which who will with you your"
  ).split(" "),
);
