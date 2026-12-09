/**
 * Stackra file contract:
 * Purpose: `ERROR_CODES_PAGE_PATH`, the error-code reference page of the Stackra core repository, repository-relative:
 *          its Runtime section lists every runtime refusal code (`checkRefusalCatalogue`).
 * Boundary: data only. A checkout without the page (an app made by `stackra create`) skips the check.
 * Runtime: node
 * Governing contract: STA-2853 (the page); STA-3950 (the Runtime section).
 */

/** The error-code reference page. */
export const ERROR_CODES_PAGE_PATH = "apps/docs/src/docs/customers/error-codes.mdx";
