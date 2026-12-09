/**
 * Stackra file contract:
 * Purpose: `DocsSiteRenders`, the binary files of a Fumadocs site that `emitDocsSite` describes and
 *          `generateDocsSite` draws at build time (STA-3788): one share card per page (1200×630 PNG, the page's title,
 *          section, language and direction) plus the site's fallback card, and the icons drawn from the brand mark
 *          (`favicon.ico` at 16, 32 and 48, a 32 PNG, the 180 Apple touch icon, the 192 and 512 manifest icons).
 * Boundary: a type only. Paths are relative to `.stackra/site/`; the emitter stays pure and never touches bytes.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (the Fumadocs site); ADR 0301 (decision 7: the derived Open Graph image); STA-3788.
 */
import type { DocsShareCard } from "#core/types/docs-share-card.type";

/** The binary files of one site. */
export interface DocsSiteRenders {
  /** The site name, the alt text of the wordmark and the fallback card's name. */
  readonly siteName: string;
  /** The wordmark drawn on every card (the dark-background logo), a path in the source files; none for a text name. */
  readonly wordmark?: string;
  /** The fallback card: drawn first, and copied to any page whose own card cannot be drawn. */
  readonly fallback: DocsShareCard;
  /** One card per page, sorted by path. */
  readonly cards: readonly DocsShareCard[];
  /** The brand mark (an SVG in the source files) and the icon files it is drawn into; absent for a site with none. */
  readonly icons?: {
    readonly from: string;
    readonly ico: { readonly path: string; readonly sizes: readonly number[] };
    readonly png: readonly { readonly path: string; readonly size: number }[];
  };
}
