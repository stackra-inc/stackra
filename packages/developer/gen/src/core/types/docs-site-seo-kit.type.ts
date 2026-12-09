/**
 * Stackra file contract:
 * Purpose: `DocsSiteSeoKit`, the part of `@stackra/seo` a generated Fumadocs site's search and share layer calls
 *          (`docsSiteSeo`): head tags over the SEO chain, JSON-LD builders, the sitemap, robots.txt and the web manifest.
 *          gen's node side loads it (`loadDocsSiteSeo`) and hands it in, so gen's core never imports `@stackra/seo`,
 *          an optional peer since STA-3932.
 * Boundary: a type only; erased at build time, so naming it installs nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decisions 3, 4 and 7); ADR 0514; STA-3788, STA-3932.
 */
import type {
  breadcrumbListJsonLd,
  headTags,
  organizationJsonLd,
  resolveSeo,
  robotsTxt,
  webManifest,
  webSiteJsonLd,
  writeSitemap,
  writeSitemapIndex,
} from "@stackra/seo";

/** The `@stackra/seo` functions the docs site's SEO layer calls. */
export type DocsSiteSeoKit = {
  /** Builds the `BreadcrumbList` JSON-LD of a page that is not a home page. */
  readonly breadcrumbListJsonLd: typeof breadcrumbListJsonLd;
  /** Turns a resolved SEO record into the page head tags. */
  readonly headTags: typeof headTags;
  /** Builds the publisher's `Organization` JSON-LD on every page. */
  readonly organizationJsonLd: typeof organizationJsonLd;
  /** Resolves one link of the SEO chain into the fields the head needs. */
  readonly resolveSeo: typeof resolveSeo;
  /** Writes `robots.txt`, which allows everything and names the sitemap. */
  readonly robotsTxt: typeof robotsTxt;
  /** Writes `site.webmanifest` with the icons drawn from the brand mark. */
  readonly webManifest: typeof webManifest;
  /** Builds the `WebSite` JSON-LD with its search action on a home page. */
  readonly webSiteJsonLd: typeof webSiteJsonLd;
  /** Writes one sitemap file with each page, its alternates and its card. */
  readonly writeSitemap: typeof writeSitemap;
  /** Writes the sitemap index past the per-file URL limit. */
  readonly writeSitemapIndex: typeof writeSitemapIndex;
};
