/**
 * Stackra file contract:
 * Purpose: `DOCS_SITE_SEO_KIT`, `@stackra/seo`'s real functions as the docs site's SEO kit, for the tests of
 *          `docsSiteSeo` and the Fumadocs renderer of `emitDocsSite`: gen's node side loads the same kit at run time
 *          (`loadDocsSiteSeo`), since `@stackra/seo` is an optional peer of gen and a dev dependency here (STA-3932).
 * Boundary: test fixture only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3788, STA-3932.
 */
import {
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

import type { DocsSiteSeoKit } from "#core/types/docs-site-seo-kit.type";

/** The real `@stackra/seo` functions. */
export const DOCS_SITE_SEO_KIT: DocsSiteSeoKit = {
  breadcrumbListJsonLd,
  headTags,
  organizationJsonLd,
  resolveSeo,
  robotsTxt,
  webManifest,
  webSiteJsonLd,
  writeSitemap,
  writeSitemapIndex,
};
