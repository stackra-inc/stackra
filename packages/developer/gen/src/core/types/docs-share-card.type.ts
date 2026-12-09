/**
 * Stackra file contract:
 * Purpose: `DocsShareCard`, one share card a generated Fumadocs site draws at build time (STA-3788): where its PNG
 *          goes, the page title, its section, language and direction.
 * Boundary: a type only; `docsSiteSeo` lists them and `renderDocsSiteImages` draws them.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 7); ADR 0514; STA-3788.
 */

/** One share card to draw. */
export interface DocsShareCard {
  /** Where the PNG goes, relative to the site root (`public/og/guides/install.png`). */
  readonly path: string;
  /** The headline: the page title (the site's description on the fallback card). */
  readonly title: string;
  /** The group the page sits in; absent on the fallback card. */
  readonly section?: string;
  /** The page's language code. */
  readonly locale: string;
  /** The page's text direction: an Arabic page's card is laid out right to left. */
  readonly dir: "ltr" | "rtl";
}
