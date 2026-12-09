/**
 * Stackra file contract:
 * Purpose: `DOCS_ORGANIZATION`, the publisher a generated docs site names in its structured data when its config sets
 *          no `organization`: Figentra, which makes Stackra and its products (STA-3788).
 * Boundary: a constant; a site that is not Figentra's sets `organization` in its DocsConfig or docs.yaml.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 4: structured data); STA-3788.
 */

/** Figentra as a site's publisher. */
export const DOCS_ORGANIZATION: { readonly name: string; readonly url: string } = Object.freeze({
  name: "Figentra",
  url: "https://figentra.com",
});
