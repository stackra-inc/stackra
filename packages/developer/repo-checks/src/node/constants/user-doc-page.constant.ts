/**
 * Stackra file contract:
 * Purpose: `USER_DOC_PAGE`, which pages are user docs for the retired-terms lint (STA-3945, STA-3947): any docs page
 *          outside `adr/` (history, checked by its own rule) and outside `customers/upgrading/` (upgrade notes that say
 *          what was removed, and so name the retired thing on purpose).
 * Boundary: data only; read by the config phase and `checkRetiredTerms`.
 * Runtime: node
 * Governing contract: ADR 0547; STA-3945; STA-3947.
 */

/** A user-doc page path. */
export const USER_DOC_PAGE =
  /^apps\/docs\/src\/docs\/(?!adr\/|customers\/upgrading\/).+\.(?:mdx|md)$/;
