/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./head` entry of @stackra/seo, the page-head pieces alone (STA-3788): the SEO chain
 *          (`resolveSeo`), the tags of a head (`headTags`) and their HTML (`renderHeadTags`), the Open Graph locale,
 *          the JSON-LD escaper and builders. A Worker that writes its pages as strings (the Figentra Registry, the
 *          static host) imports this entry so its bundle carries no configuration class, container or schema library.
 * Boundary: names each re-export and declares nothing; every file it names is pure and free of Node and Worker APIs
 *           and of `@stackra/config`. The `.` entry still exports the same functions.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); ADR 0301 (decisions 4 and 7); STA-3788.
 */
export { breadcrumbListJsonLd } from "#core/functions/breadcrumb-list-json-ld.function";
export { headTags } from "#core/functions/head-tags.function";
export { ogLocale } from "#core/functions/og-locale.function";
export { organizationJsonLd } from "#core/functions/organization-json-ld.function";
export { renderHeadTags } from "#core/functions/render-head-tags.function";
export { resolveSeo } from "#core/functions/resolve-seo.function";
export { serializeJsonLd } from "#core/functions/serialize-json-ld.function";
export { webSiteJsonLd } from "#core/functions/web-site-json-ld.function";
export type { HeadOptions } from "#core/types/head-options.type";
export type { HeadTag } from "#core/types/head-tag.type";
export type { JsonLd } from "#core/types/json-ld.type";
export type { ResolvedSeo } from "#core/types/resolved-seo.type";
export type { Seo } from "#core/types/seo.type";
