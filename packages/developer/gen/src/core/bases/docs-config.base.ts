/**
 * Stackra file contract:
 * Purpose: `DocsConfig`, the typed site configuration of a docs app: `src/config/docs.config.ts` exports one subclass,
 *          and gen renders the Mintlify `docs.json` of `.stackra/site/` from it. It holds the site name, theme,
 *          colours, logo and favicon (paths under `src/assets`), the tabs and navigation groups, the navbar and
 *          footer, the services whose API reference the site carries, the redirects of moved paths, the site's
 *          languages (`locales`), the public origin and publisher every page's SEO head names (`url`,
 *          `organization`, `themeColor`; STA-3788), and `raw`, the tool keys gen does not own (fonts, appearance,
 *          search, …).
 * Boundary: data only: field initializers, no method, no environment read. Gen imports the file and reads the fields
 *           of a new instance; nothing else in it runs. It lives in `@stackra/gen` because only gen reads it, and every
 *           docs app already has gen as a dev dependency; no runtime package carries it (decision recorded in the
 *           ADR 0002 amendment of 2026-10-27).
 * Runtime: isomorphic
 * Governing contract: ADR 0002 (2026-10-27 amendment); ADR 0295 (decisions 3 and 4: a tool's shape minus the keys
 *                     Stackra owns, `raw` for the rest; a Config class in `src/config/`); STA-1316; STA-3788 (the SEO
 *                     head, share cards and icons of a Fumadocs site).
 */
import type { Json } from "@stackra/contracts";

import type { DocsLink } from "#core/types/docs-link.type";
import type { DocsLocale } from "#core/types/docs-locale.type";
import type { DocsTab } from "#core/types/docs-tab.type";

/**
 * The site configuration of a docs app.
 *
 * @example
 * export class HandbookDocsConfig extends DocsConfig {
 *   override readonly name = "Handbook";
 *   override readonly colors = { primary: "#0B0D0F" };
 *   override readonly navigation = [{ tab: "Guides", groups: [{ group: "Start", pages: ["index"] }] }];
 * }
 */
export abstract class DocsConfig {
  /** The site name. */
  abstract readonly name: string;

  /** One sentence for search engines and the site header. */
  readonly description?: string;

  /**
   * The site's public origin (`https://docs.acme.test`), the base of every canonical link, hreflang alternate, share
   * card URL, sitemap entry and structured-data URL. Left out, gen takes the production domain of the member's
   * `runway.yaml`; with neither, the head's URLs are site-relative and gen warns (`docs_site_url_missing`).
   */
  readonly url?: string;

  /**
   * Who publishes the site, written into every page's structured data (`Organization`, the publisher of each article
   * and of the site); Figentra when left out.
   */
  readonly organization?: {
    readonly name: string;
    readonly url: string;
    readonly sameAs?: readonly string[];
  };

  /**
   * The browser chrome colour (`theme-color`) for light and dark, and the web manifest's colours; the stackra theme's
   * page background (`@stackra/tokens`) when left out.
   */
  readonly themeColor?: { readonly light: string; readonly dark: string };

  /** The Mintlify theme. */
  readonly theme: string = "mint";

  /** The brand colours. */
  abstract readonly colors: {
    readonly primary: string;
    readonly light?: string;
    readonly dark?: string;
  };

  /** The logo for light and dark mode, as paths under `src/assets` (`logo/light.svg`). */
  readonly logo?: { readonly light: string; readonly dark: string; readonly href?: string };

  /** The favicon, a path under `src/assets`. */
  readonly favicon?: string;

  /** The tabs, in order. */
  abstract readonly navigation: readonly DocsTab[];

  /** The navbar links and its one primary button. */
  readonly navbar?: { readonly links?: readonly DocsLink[]; readonly primary?: DocsLink };

  /** The footer: social profile URLs by network, and link columns. */
  readonly footer?: {
    readonly socials?: Readonly<Record<string, string>>;
    readonly links?: readonly { readonly header: string; readonly items: readonly DocsLink[] }[];
  };

  /** The service keys whose API reference the site carries, from each service's committed manifest. */
  readonly apiReference: readonly string[] = [];

  /**
   * The site's languages, the default first. Empty (the default) is one language, the pages as written. With locales, a
   * page of another locale sits beside its default page as `<page>.<code>.mdx` and is served under `/<code>/`, with
   * the locale's direction, interface strings and language switch (Fumadocs sites only).
   */
  readonly locales: readonly DocsLocale[] = [];

  /**
   * Paths that moved: each `from` answers with a permanent redirect to `to`, a page path or an absolute URL. The
   * Fumadocs site writes them to `public/_redirects` (STA-2026); `from` may not be a page's own path.
   */
  readonly redirects: readonly { readonly from: string; readonly to: string }[] = [];

  /**
   * The tool's keys gen does not own, passed through as they are; an owned key here is refused. For the Mintlify
   * site these are `docs.json` keys; for the Fumadocs site, layout options (`BaseLayoutProps`).
   */
  readonly raw: Readonly<Record<string, Json>> = {};
}
