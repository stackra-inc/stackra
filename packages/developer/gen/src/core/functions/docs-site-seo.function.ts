/**
 * Stackra file contract:
 * Purpose: `docsSiteSeo`, the search and share layer of a generated Fumadocs site (STA-3788), built from the
 *          design system's SEO patterns (`@stackra/seo`, ADR 0301) rather than hand-written tags:
 *          - `app/seo.json`: every page's whole `<head>` (`headTags` over `resolveSeo`): title, description,
 *            canonical link on the site's origin, hreflang alternates for a translated page, Open Graph with
 *            `og:locale` and the 1200×630 card's size and alt text, the X large-image card, `theme-color` for light
 *            and dark, and JSON-LD (the publisher's `Organization` on every page; `WebSite` with its `SearchAction`
 *            and a `WebPage` on a home page; `TechArticle` and `BreadcrumbList` on every other page). The page
 *            route's loader reads it at prerender time, so none of it reaches the browser bundle;
 *          - `public/sitemap.xml` with each page's `lastmod`, its alternates and its card (a sitemap index over
 *            `public/sitemaps/` past 50,000 URLs), `public/robots.txt` that allows everything and names the sitemap,
 *            and `public/site.webmanifest` with the icons;
 *          - the share cards and icons gen draws at build time (`DocsSiteRenders`): one card per page in its
 *            language and direction, the site's fallback card, and the icons from the brand mark.
 * Boundary: pure and deterministic: files sorted by path, keys in a fixed order. With no origin the URLs are
 *           site-relative (`/guides/x`) and the caller has already warned (`docs_site_url_missing`). A favicon that is
 *           not an SVG draws no icons and writes no manifest (the browser keeps the favicon link).
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decisions 3, 4 and 7: robots, structured data, the SEO chain and the derived image);
 *                     ADR 0514 (the prerendered Fumadocs site on a Worker); STA-3788.
 */
import type { HeadTag, JsonLd, SitemapEntry } from "@stackra/seo";

import { SHARE_CARD } from "#core/constants/share-card.constant";
import { shareCardOf } from "#core/functions/share-card-of.function";
import type { DocsSeoPage } from "#core/types/docs-seo-page.type";
import type { DocsSeoSite } from "#core/types/docs-seo-site.type";
import type { DocsShareCard } from "#core/types/docs-share-card.type";
import type { DocsSiteRenders } from "#core/types/docs-site-renders.type";
import type { DocsSiteSeoKit } from "#core/types/docs-site-seo-kit.type";
import type { GeneratedFile } from "#core/types/generated-file.type";

/** The URLs one sitemap file may hold (the protocol's limit). */
const SITEMAP_URLS = 50_000;

/** The icon files drawn from the brand mark: the ICO sizes and each PNG with its size. */
const ICO_SIZES = [16, 32, 48] as const;
const PNG_ICONS = [
  { path: "public/icon-32.png", size: 32 },
  { path: "public/apple-touch-icon.png", size: 180 },
  { path: "public/icon-192.png", size: 192 },
  { path: "public/icon-512.png", size: 512 },
] as const;

/** The fallback card, relative to `public/`. */
const FALLBACK_CARD = "og/site.png";

/**
 * The SEO files of a site and the binary files to draw.
 *
 * @param site - the site-wide facts.
 * @param pages - every page the site prerenders, in any order.
 * @param kit - `@stackra/seo`'s functions, which gen's node side loads (`loadDocsSiteSeo`): an optional peer of gen.
 * @example
 * const { files, renders } = docsSiteSeo(site, pages, await loadDocsSiteSeo());
 * files.map((file) => file.path); // ["app/seo.json", "public/robots.txt", "public/site.webmanifest", "public/sitemap.xml"]
 */
export function docsSiteSeo(
  site: DocsSeoSite,
  pages: readonly DocsSeoPage[],
  kit: DocsSiteSeoKit,
): { readonly files: GeneratedFile[]; readonly renders: DocsSiteRenders } {
  const {
    breadcrumbListJsonLd,
    headTags,
    organizationJsonLd,
    resolveSeo,
    robotsTxt,
    webManifest,
    webSiteJsonLd,
    writeSitemap,
    writeSitemapIndex,
  } = kit;
  const absolute = (path: string): string => `${site.origin}${path}`;
  const organizationId = `${site.organization.url.replace(/\/+$/, "")}/#organization`;
  const websiteId = absolute("/#website");
  const publisher = { "@id": organizationId };
  const organization = organizationJsonLd({
    name: site.organization.name,
    url: site.organization.url,
    id: organizationId,
    ...(site.mark === undefined ? {} : { logo: absolute("/icon-512.png") }),
    ...(site.organization.sameAs === undefined ? {} : { sameAs: site.organization.sameAs }),
  });
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy built here; toSorted is ES2023 and the base lib is ES2022
  const sorted = [...pages].sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));

  // Each page's head: one link of the SEO chain (title, description, image, type, structured data), then the derived
  // fields (`resolveSeo`), then the tags (`headTags`).
  const heads: Record<string, readonly HeadTag[]> = {};
  for (const page of sorted) {
    const canonical = absolute(page.url);
    const image = absolute(`/${shareCardOf(page.url)}`);
    const description =
      page.description ?? site.description ?? `${page.title}, in the ${site.name} documentation.`;
    const alternates =
      Object.keys(page.languages).length < 2 ? {} : alternatesOf(page, site, absolute);
    const jsonLd: JsonLd[] = page.home
      ? [
          webSiteJsonLd({
            name: site.name,
            url: absolute(page.homeUrl === "/" ? "/" : page.homeUrl),
            id: websiteId,
            ...(site.description === undefined ? {} : { description: site.description }),
            inLanguage:
              site.locales.length > 1 ? site.locales.map((locale) => locale.code) : page.locale,
            publisher,
            searchUrl: absolute("/?q={search_term_string}"),
          }),
          {
            "@type": "WebPage",
            name: page.title,
            description,
            url: canonical,
            inLanguage: page.locale,
            isPartOf: { "@id": websiteId },
            primaryImageOfPage: {
              "@type": "ImageObject",
              url: image,
              width: SHARE_CARD.width,
              height: SHARE_CARD.height,
            },
          },
          organization,
        ]
      : [
          {
            "@type": "TechArticle",
            headline: page.title,
            description,
            url: canonical,
            mainEntityOfPage: canonical,
            inLanguage: page.locale,
            image: {
              "@type": "ImageObject",
              url: image,
              width: SHARE_CARD.width,
              height: SHARE_CARD.height,
            },
            ...(page.section === undefined ? {} : { articleSection: page.section }),
            ...(page.lastmod === undefined ? {} : { dateModified: page.lastmod }),
            isPartOf: { "@id": websiteId },
            author: publisher,
            publisher,
          },
          breadcrumbListJsonLd([
            { name: site.name, url: absolute(page.homeUrl) },
            { name: page.title, url: canonical },
          ]),
          organization,
        ];
    const seo = resolveSeo(
      [{ title: page.title, description, image, type: page.home ? "website" : "article", jsonLd }],
      { name: site.name, canonical, alternates, image, indexable: true },
      // A home page is titled by its own words alone: they already name the site.
      { titleTemplate: page.home ? "%s" : "%s · {siteName}", hreflang: true, jsonLd: true },
    );
    heads[page.url] = headTags(seo, {
      locale: page.locale,
      localeAlternates: Object.keys(page.languages),
      image: {
        width: SHARE_CARD.width,
        height: SHARE_CARD.height,
        type: SHARE_CARD.type,
        alt: page.section === undefined ? page.title : `${page.title} · ${page.section}`,
      },
      themeColor: site.themeColor,
    });
  }

  // The sitemap: every page with its lastmod, alternates and card; an index over numbered files past the limit.
  const entries: SitemapEntry[] = sorted.map((page) => ({
    loc: absolute(page.url),
    ...(page.lastmod === undefined ? {} : { lastmod: page.lastmod }),
    ...(Object.keys(page.languages).length < 2
      ? {}
      : { alternates: alternatesOf(page, site, absolute) }),
    images: [absolute(`/${shareCardOf(page.url)}`)],
  }));
  const sitemaps: GeneratedFile[] =
    entries.length <= SITEMAP_URLS
      ? [{ path: "public/sitemap.xml", content: writeSitemap(entries) }]
      : chunks(entries, SITEMAP_URLS).flatMap((chunk, index) => [
          { path: `public/sitemaps/sitemap-${index + 1}.xml`, content: writeSitemap(chunk) },
        ]);
  if (sitemaps.length > 1)
    sitemaps.push({
      path: "public/sitemap.xml",
      content: writeSitemapIndex(
        sitemaps.map((file) => absolute(`/${file.path.slice("public/".length)}`)),
      ),
    });

  const files: GeneratedFile[] = [
    { path: "app/seo.json", content: `${JSON.stringify(heads, null, 2)}\n` },
    {
      path: "public/robots.txt",
      content: robotsTxt({
        groups: [{ userAgent: "*", allow: ["/"], disallow: [] }],
        sitemap: absolute("/sitemap.xml"),
      }),
    },
    ...sitemaps,
    ...(site.mark === undefined
      ? []
      : [
          {
            path: "public/site.webmanifest",
            content: webManifest({
              name: site.name,
              shortName: site.name,
              ...(site.description === undefined ? {} : { description: site.description }),
              themeColor: site.themeColor.light,
              backgroundColor: site.themeColor.light,
              lang: site.defaultLocale,
              dir: site.locales.find((locale) => locale.code === site.defaultLocale)?.dir ?? "ltr",
              icons: PNG_ICONS.filter((icon) => icon.size >= 192).map((icon) => ({
                src: `/${icon.path.slice("public/".length)}`,
                sizes: `${icon.size}x${icon.size}`,
                type: "image/png",
              })),
            }),
          },
        ]),
  ];

  const cards: DocsShareCard[] = sorted.map((page) => ({
    path: `public/${shareCardOf(page.url)}`,
    title: page.title,
    ...(page.section === undefined ? {} : { section: page.section }),
    locale: page.locale,
    dir: page.dir,
  }));
  const renders: DocsSiteRenders = {
    siteName: site.name,
    ...(site.wordmark === undefined ? {} : { wordmark: site.wordmark }),
    fallback: {
      path: `public/${FALLBACK_CARD}`,
      title: site.description ?? site.name,
      locale: site.defaultLocale,
      dir: site.locales.find((locale) => locale.code === site.defaultLocale)?.dir ?? "ltr",
    },
    cards,
    ...(site.mark === undefined
      ? {}
      : {
          icons: {
            from: site.mark,
            ico: { path: "public/favicon.ico", sizes: ICO_SIZES },
            png: PNG_ICONS,
          },
        }),
  };
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here; toSorted is ES2023 and the base lib is ES2022
  return { files: files.sort((a, b) => (a.path < b.path ? -1 : 1)), renders };
}

/** hreflang to absolute URL for a translated page, `x-default` on the default language's page. */
function alternatesOf(
  page: DocsSeoPage,
  site: DocsSeoSite,
  absolute: (path: string) => string,
): Record<string, string> {
  const urls: Record<string, string> = {};
  for (const locale of site.locales) {
    const url = page.languages[locale.code];
    if (url !== undefined) urls[locale.code] = absolute(url);
  }
  const fallback = page.languages[site.defaultLocale];
  if (fallback !== undefined) urls["x-default"] = absolute(fallback);
  return urls;
}

/** `items` in runs of `size`. */
function chunks<T>(items: readonly T[], size: number): T[][] {
  const runs: T[][] = [];
  for (let index = 0; index < items.length; index += size)
    runs.push(items.slice(index, index + size));
  return runs;
}
