/**
 * Stackra file contract:
 * Purpose: `SHARE_CARD_PATH`, where the Figentra share card the build draws is served (`/og/figentra.png`, STA-3788).
 *          The static page names it as its `og:image`, and the registry's browse pages name it on this host too
 *          (workers/registry/src/browse/page-meta.ts).
 * Boundary: a constant only; change both workers together.
 * Runtime: node
 * Governing contract: ADR 0284 (hosted static files); STA-3788.
 */

/** The share card's path on the static host. */
export const SHARE_CARD_PATH = "/og/figentra.png";
