/**
 * Stackra file contract:
 * Purpose: `HeadOptions`, what `headTags` adds to a resolved SEO head beyond the SEO chain: the page's locale and the
 *          locales it also exists in (Open Graph `og:locale` and `og:locale:alternate`), the share image's size, alt
 *          text and type, the X (Twitter) card kind and handles, and the browser `theme-color` for light and dark.
 * Boundary: a type only; every field is optional, and a missing one writes no tag (never an empty one).
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 7); STA-3788.
 */

/** The extras of one page's head. */
export interface HeadOptions {
  /** The page's language as a BCP 47 code (`en`, `ar`, `ar-SA`); written as `og:locale`. */
  readonly locale?: string | undefined;
  /** The other languages the page exists in, as BCP 47 codes; each written as `og:locale:alternate`. */
  readonly localeAlternates?: readonly string[] | undefined;
  /** The share image's facts: pixel size, alt text and media type. */
  readonly image?:
    | {
        readonly width?: number | undefined;
        readonly height?: number | undefined;
        readonly alt?: string | undefined;
        readonly type?: string | undefined;
      }
    | undefined;
  /** The X (Twitter) card: its kind (large image when the page has an image) and the site's and author's handles. */
  readonly twitter?:
    | {
        readonly card?: "summary" | "summary_large_image" | undefined;
        readonly site?: string | undefined;
        readonly creator?: string | undefined;
      }
    | undefined;
  /** The browser chrome colour: one for both schemes, or one for light and one for dark. */
  readonly themeColor?: string | { readonly light: string; readonly dark: string } | undefined;
}
