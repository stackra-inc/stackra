/**
 * Stackra file contract:
 * Purpose: `FIGENTRA_FAVICON_SVG`, the Figentra favicon (Brand System 2.0.0, `brands/figentra/logo/favicon.svg`,
 *          approved): the F symbol in paper with the gold bar on an ink tile. The shared hosts carry the company's
 *          mark, not one product's (STA-3774); STA-3788 adds it as the hosts' browser icon.
 * Boundary: a constant only; outlined vector artwork, no live text, no external reference. Re-copy it from the brand
 *           when the mark changes.
 * Runtime: isomorphic
 * Governing contract: ADR 0024 (the brand assets); STA-3774; STA-3788.
 */

/** The Figentra favicon as SVG markup. */
export const FIGENTRA_FAVICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 64 64" role="img" aria-label="Figentra"><rect width="64" height="64" rx="14" fill="#0B0D0F"/><g transform="scale(4)" shape-rendering="crispEdges"><rect x="6" y="2" width="1" height="10" fill="#F5F6F3"/><rect x="6" y="2" width="4" height="1" fill="#F5F6F3"/><rect x="4" y="6" width="5" height="1" fill="#F5F6F3"/><rect x="4" y="13" width="8" height="1" fill="#F8BD40"/></g></svg>';
