/**
 * Stackra file contract:
 * Purpose: `REFUSALS_DOCS_URL`, the published docs page of gen's refusal catalogue. A catalogued code's docs anchor is
 *          this URL, `#`, and the code (`refusalDocument`), because the generated page gives each code a heading
 *          whose slug is the code itself.
 * Boundary: a constant. The page is `apps/docs/src/docs/build/refusals.mdx`, written by `stackra refusals` from the
 *           same catalogue; moving it means a redirect in the docs config and a change here.
 * Runtime: isomorphic
 * Governing contract: ADR 0002 (the docs site); STA-3294 question 8 (the published refusal catalogue).
 */

/** The docs page that explains every gen refusal code. */
export const REFUSALS_DOCS_URL = "https://docs.stackra.figentra.com/build/refusals";
