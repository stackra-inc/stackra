/**
 * Stackra file contract:
 * Purpose: `SHARE_CARD`, the size and type of a generated site's share cards: 1200×630 PNG, the Open Graph and
 *          X large-image size (STA-3788).
 * Boundary: a constant; the head's `og:image:*` tags and the renderer read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0301; ADR 0514; STA-3788.
 */

/** The share card size: the Open Graph and X large-image size. */
export const SHARE_CARD = Object.freeze({ width: 1200, height: 630, type: "image/png" });
