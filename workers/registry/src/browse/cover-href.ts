/**
 * Stackra file contract:
 * Purpose: `coverHref`: the same-origin path of one version's declared cover or icon, served by the cover route
 *          (`GET /-/stackra/v1/cover/@scope/name/<version>`, `handleCover`, STA-3826).
 * Boundary: pure. A relative path on the host the page came from, so the image request stays inside the page's CSP
 *           (`img-src 'self'`) on every host the registry answers on. The version is in the path, so the answer is
 *           immutable and cached for a year.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3826.
 */

/**
 * The cover route's path for one version of a package.
 *
 * @example
 * coverHref("@stackra/core", "0.1.0"); // "/-/stackra/v1/cover/@stackra/core/0.1.0"
 */
export const coverHref = (name: string, version: string): string =>
  `/-/stackra/v1/cover/${name}/${encodeURIComponent(version)}`;
