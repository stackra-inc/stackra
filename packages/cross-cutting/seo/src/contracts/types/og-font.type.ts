/**
 * Stackra file contract:
 * Purpose: `OgFont`, one font face handed to the Open Graph renderer instead of the faces it fetches: its family name
 *          (what `OgCard.typeface` names), its bytes (TTF, OTF or WOFF; the layout engine reads no WOFF2), its weight
 *          and style. A build that renders cards with no network passes the design system's own files this way.
 * Boundary: a type only, in the leaf entry beside `OgCard` so a caller can type the faces it loads.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 7); ADR 0302 (the theme's type stacks); STA-3788.
 */

/** One font face of a card. */
export interface OgFont {
  /** The family name the card's `typeface` names. */
  readonly name: string;
  /** The face's bytes: TTF, OTF or WOFF. */
  readonly data: ArrayBuffer | Uint8Array;
  /** The weight the face draws. */
  readonly weight: 400 | 500 | 600 | 700;
  /** The style the face draws. */
  readonly style: "normal" | "italic";
}
