/**
 * Stackra file contract:
 * Purpose: `DocsSeoSite`, the site-wide facts of a generated Fumadocs site's search and share layer
 *          (`docsSiteSeo`, STA-3788): name, description, origin, publisher, languages, theme colours, brand mark and
 *          wordmark.
 * Boundary: a type only; `emitDocsSite` builds it from the DocsConfig and the input's origin.
 * Runtime: isomorphic
 * Governing contract: ADR 0301; ADR 0514; STA-3788.
 */

/** The site-wide facts of the layer. */
export interface DocsSeoSite {
  /** The site name. */
  readonly name: string;
  /** The site description, also every page's description fallback. */
  readonly description?: string | undefined;
  /** The public origin without a trailing slash, or `""` when unknown. */
  readonly origin: string;
  /** The organization that publishes the site, named as publisher in every page's structured data. */
  readonly organization: {
    readonly name: string;
    readonly url: string;
    readonly sameAs?: readonly string[] | undefined;
  };
  /** The default language's code: an untranslated page's language and the sitemap's `x-default`. */
  readonly defaultLocale: string;
  /** Every language of the site with its text direction, the default first. */
  readonly locales: readonly { readonly code: string; readonly dir: "ltr" | "rtl" }[];
  /** The browser chrome colours. */
  readonly themeColor: { readonly light: string; readonly dark: string };
  /** The brand mark (an SVG path under `assets/`), or none. */
  readonly mark?: string | undefined;
  /** The dark-background wordmark (an SVG path under `assets/`), or none. */
  readonly wordmark?: string | undefined;
}
