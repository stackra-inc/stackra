/**
 * Stackra file contract:
 * Purpose: `shareCardOf`, the share card file of a page URL under `public/` (`/` is `og/index.png`,
 *          `/guides/install` is `og/guides/install.png`) (STA-3788).
 * Boundary: a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0301; ADR 0514; STA-3788.
 */

/** The card file of a page URL (`/` is `og/index.png`, `/ar` is `og/ar.png`), relative to `public/`. */
export function shareCardOf(url: string): string {
  const path = url.replaceAll(/^\/+|\/+$/g, "");
  return `og/${path === "" ? "index" : path}.png`;
}
