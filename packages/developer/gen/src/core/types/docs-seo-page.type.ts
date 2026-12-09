/**
 * Stackra file contract:
 * Purpose: `DocsSeoPage`, one prerendered page of a generated Fumadocs site as its search and share layer
 *          (`docsSiteSeo`, STA-3788) sees it: URL, title, description, section, language, direction, home flag, the
 *          same page in its other languages and its last change.
 * Boundary: a type only; `emitDocsSite` builds one per page from the navigation and the frontmatter.
 * Runtime: isomorphic
 * Governing contract: ADR 0301; ADR 0514; STA-3788.
 */

/** One page of the site as the SEO layer sees it. */
export interface DocsSeoPage {
  /** Its URL path (`/`, `/guides/install`, `/ar/guides/install`). */
  readonly url: string;
  /** Its frontmatter title. */
  readonly title: string;
  /** Its frontmatter description, when it has one. */
  readonly description?: string | undefined;
  /** The navigation group it sits in, in its own language; absent for none. */
  readonly section?: string | undefined;
  /** Its language code. */
  readonly locale: string;
  /** Its text direction. */
  readonly dir: "ltr" | "rtl";
  /** Whether it is a home page (the site's, or a language's). */
  readonly home: boolean;
  /** The URL path of the same page in each language it exists in, its own included; empty when it has one only. */
  readonly languages: Readonly<Record<string, string>>;
  /** The URL path of its language's home page. */
  readonly homeUrl: string;
  /** When it last changed, ISO 8601; absent when unknown. */
  readonly lastmod?: string | undefined;
}
