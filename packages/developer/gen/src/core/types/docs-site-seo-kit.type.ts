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
  readonly breadcrumbListJsonLd: typeof breadcrumbListJsonLd;
  readonly headTags: typeof headTags;
  readonly organizationJsonLd: typeof organizationJsonLd;
  readonly resolveSeo: typeof resolveSeo;
  readonly robotsTxt: typeof robotsTxt;
  readonly webManifest: typeof webManifest;
  readonly webSiteJsonLd: typeof webSiteJsonLd;
  readonly writeSitemap: typeof writeSitemap;
  readonly writeSitemapIndex: typeof writeSitemapIndex;
};
