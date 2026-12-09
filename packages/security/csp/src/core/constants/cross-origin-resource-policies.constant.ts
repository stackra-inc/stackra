/**
 * Stackra file contract:
 * Purpose: `CROSS_ORIGIN_RESOURCE_POLICIES`, the values of the `Cross-Origin-Resource-Policy` header
 *          `CspConfig.crossOriginResourcePolicy` may take, narrowest first.
 * Boundary: the three values the header defines, so a typo fails boot. The default is `same-site`: another site cannot
 *           embed the response with a no-cors request (an image, a script, a `<link>`), which closes the Spectre-style
 *           cross-origin read, while the app's own subdomains still can. A host that serves assets to other sites (a
 *           media CDN, a public widget) sets `cross-origin` for them, on purpose. Internal: the schema and the options
 *           class read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (edge headers); STA-3979 (F9 of the 2026-12-09 security audit).
 */

/** The allowed `Cross-Origin-Resource-Policy` values. */
export const CROSS_ORIGIN_RESOURCE_POLICIES = Object.freeze([
  "same-origin",
  "same-site",
  "cross-origin",
] as const);
