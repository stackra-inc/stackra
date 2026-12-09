/**
 * Stackra file contract:
 * Purpose: unit tests of `docsSiteSeo` (STA-3788), every file and tag it writes: `app/seo.json` (an article page's
 *          title, description, canonical, Open Graph with the 1200×630 card, X large-image card, theme colours,
 *          `TechArticle`, `BreadcrumbList` and `Organization`; a home page's own title with `WebSite` and its
 *          `SearchAction` and a `WebPage`; hreflang and `og:locale:alternate` only on a translated page; the site
 *          description as a fallback), `sitemap.xml` (lastmod, alternates, the card as an image; an index past 50,000
 *          URLs), `robots.txt` (allow all, the sitemap), `site.webmanifest` (the 192 and 512 icons), the card jobs (one
 *          per page, an Arabic page right to left, the fallback card) and the icon jobs; and site-relative URLs and no
 *          manifest or icons without an origin or an SVG mark.
 * Boundary: test only; plain inputs, no file system.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0301; STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { DOCS_SITE_SEO_KIT as seo } from "#core/__tests__/fixtures/docs-site-seo-kit.fixture";
import { docsSiteSeo } from "#core/functions/docs-site-seo.function";
import type { DocsSeoPage } from "#core/types/docs-seo-page.type";
import type { DocsSeoSite } from "#core/types/docs-seo-site.type";

/** A two-language docs site on its origin. */
const SITE: DocsSeoSite = {
  name: "Handbook",
  description: "The handbook.",
  origin: "https://docs.acme.test",
  organization: { name: "Figentra", url: "https://figentra.com" },
  defaultLocale: "en",
  locales: [
    { code: "en", dir: "ltr" },
    { code: "ar", dir: "rtl" },
  ],
  themeColor: { light: "#F5F6F3", dark: "#0B0D0F" },
  mark: "assets/favicon.svg",
  wordmark: "assets/logo/dark.svg",
};

/** The home page, an article with an Arabic translation, and that translation. */
const PAGES: DocsSeoPage[] = [
  {
    url: "/",
    title: "Introduction",
    description: "Start here.",
    section: "Start",
    locale: "en",
    dir: "ltr",
    home: true,
    languages: {},
    homeUrl: "/",
  },
  {
    url: "/install",
    title: "Install",
    section: "Start",
    locale: "en",
    dir: "ltr",
    home: false,
    languages: { en: "/install", ar: "/ar/install" },
    homeUrl: "/",
    lastmod: "2026-12-01T10:00:00.000Z",
  },
  {
    url: "/ar/install",
    title: "التثبيت",
    description: "ثبّت الأداة.",
    section: "البداية",
    locale: "ar",
    dir: "rtl",
    home: false,
    languages: { en: "/install", ar: "/ar/install" },
    homeUrl: "/ar",
  },
];

/** A file's text by path. */
const text = (files: { path: string; content: string }[], path: string): string =>
  files.find((file) => file.path === path)?.content ?? "";

/** The head of `url` as `tag attr=value… | text` lines. */
function head(url: string, site = SITE, pages = PAGES): string[] {
  const heads = JSON.parse(text(docsSiteSeo(site, pages, seo).files, "app/seo.json")) as Record<
    string,
    { tag: string; attributes: Record<string, string>; text?: string }[]
  >;
  return (heads[url] ?? []).map(
    (tag) =>
      `${tag.tag}${Object.entries(tag.attributes)
        .map(([key, value]) => ` ${key}=${value}`)
        .join("")}${tag.text === undefined ? "" : ` | ${tag.text}`}`,
  );
}

/** The JSON-LD blocks of `url`. */
const jsonLd = (url: string): Record<string, unknown>[] =>
  head(url)
    .filter((line) => line.startsWith("script"))
    .map((line) => JSON.parse(line.slice(line.indexOf("| ") + 2)) as Record<string, unknown>);

describe("docsSiteSeo", () => {
  it("writes the SEO files, sorted by path", () => {
    expect(docsSiteSeo(SITE, PAGES, seo).files.map((file) => file.path)).toEqual([
      "app/seo.json",
      "public/robots.txt",
      "public/site.webmanifest",
      "public/sitemap.xml",
    ]);
  });

  it("writes an article page's whole head", () => {
    expect(head("/install").filter((line) => !line.startsWith("script"))).toEqual([
      "title | Install · Handbook",
      "meta name=description content=The handbook.",
      "link rel=canonical href=https://docs.acme.test/install",
      "link rel=alternate hreflang=en href=https://docs.acme.test/install",
      "link rel=alternate hreflang=ar href=https://docs.acme.test/ar/install",
      "link rel=alternate hreflang=x-default href=https://docs.acme.test/install",
      "meta property=og:type content=article",
      "meta property=og:site_name content=Handbook",
      "meta property=og:title content=Install · Handbook",
      "meta property=og:description content=The handbook.",
      "meta property=og:url content=https://docs.acme.test/install",
      "meta property=og:locale content=en_US",
      "meta property=og:locale:alternate content=ar_AR",
      "meta property=og:image content=https://docs.acme.test/og/install.png",
      "meta property=og:image:secure_url content=https://docs.acme.test/og/install.png",
      "meta property=og:image:type content=image/png",
      "meta property=og:image:width content=1200",
      "meta property=og:image:height content=630",
      "meta property=og:image:alt content=Install · Start",
      "meta name=twitter:card content=summary_large_image",
      "meta name=twitter:title content=Install · Handbook",
      "meta name=twitter:description content=The handbook.",
      "meta name=twitter:image content=https://docs.acme.test/og/install.png",
      "meta name=twitter:image:alt content=Install · Start",
      "meta name=theme-color media=(prefers-color-scheme: light) content=#F5F6F3",
      "meta name=theme-color media=(prefers-color-scheme: dark) content=#0B0D0F",
    ]);
  });

  it("describes an article with TechArticle, its breadcrumbs and the publisher", () => {
    expect(jsonLd("/install")).toEqual([
      {
        "@context": "https://schema.org",
        "@type": "TechArticle",
        headline: "Install",
        description: "The handbook.",
        url: "https://docs.acme.test/install",
        mainEntityOfPage: "https://docs.acme.test/install",
        inLanguage: "en",
        image: {
          "@type": "ImageObject",
          url: "https://docs.acme.test/og/install.png",
          width: 1200,
          height: 630,
        },
        articleSection: "Start",
        dateModified: "2026-12-01T10:00:00.000Z",
        isPartOf: { "@id": "https://docs.acme.test/#website" },
        author: { "@id": "https://figentra.com/#organization" },
        publisher: { "@id": "https://figentra.com/#organization" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Handbook", item: "https://docs.acme.test/" },
          {
            "@type": "ListItem",
            position: 2,
            name: "Install",
            item: "https://docs.acme.test/install",
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        "@id": "https://figentra.com/#organization",
        name: "Figentra",
        url: "https://figentra.com",
        logo: "https://docs.acme.test/icon-512.png",
      },
    ]);
  });

  it("titles a home page by its own words and describes the site with its search action", () => {
    expect(head("/")[0]).toBe("title | Introduction");
    expect(head("/")).toContain("meta property=og:type content=website");
    expect(head("/").some((line) => line.includes("hreflang"))).toBe(false);
    const [website, webpage] = jsonLd("/");
    expect(website).toMatchObject({
      "@type": "WebSite",
      "@id": "https://docs.acme.test/#website",
      url: "https://docs.acme.test/",
      inLanguage: ["en", "ar"],
      potentialAction: {
        "@type": "SearchAction",
        target: { urlTemplate: "https://docs.acme.test/?q={search_term_string}" },
      },
    });
    expect(webpage).toMatchObject({
      "@type": "WebPage",
      name: "Introduction",
      url: "https://docs.acme.test/",
    });
  });

  it("writes an Arabic page in its own language, with breadcrumbs from its language's home", () => {
    const lines = head("/ar/install");
    expect(lines).toContain("meta property=og:locale content=ar_AR");
    expect(lines).toContain("meta property=og:locale:alternate content=en_US");
    expect(lines).toContain("meta name=description content=ثبّت الأداة.");
    expect(JSON.stringify(jsonLd("/ar/install"))).toContain('"item":"https://docs.acme.test/ar"');
  });

  it("writes the sitemap with lastmod, alternates and each card", () => {
    const sitemap = text(docsSiteSeo(SITE, PAGES, seo).files, "public/sitemap.xml");
    expect(sitemap.match(/<url>/g)).toHaveLength(3);
    expect(sitemap).toContain("<loc>https://docs.acme.test/install</loc>");
    expect(sitemap).toContain("<lastmod>2026-12-01T10:00:00.000Z</lastmod>");
    expect(sitemap).toContain(
      '<xhtml:link rel="alternate" hreflang="ar" href="https://docs.acme.test/ar/install"/>',
    );
    expect(sitemap).toContain("<image:loc>https://docs.acme.test/og/ar/install.png</image:loc>");
  });

  it("writes a sitemap index past 50,000 URLs", () => {
    const many = Array.from({ length: 50_001 }, (_, index) => ({
      ...PAGES[1],
      url: `/p/${index}`,
      languages: {},
    })) as DocsSeoPage[];
    const files = docsSiteSeo(SITE, many, seo).files;
    expect(files.map((file) => file.path)).toContain("public/sitemaps/sitemap-2.xml");
    expect(text(files, "public/sitemap.xml")).toContain(
      "<sitemap><loc>https://docs.acme.test/sitemaps/sitemap-1.xml</loc></sitemap>",
    );
  });

  it("allows every crawler and names the sitemap in robots.txt", () => {
    expect(text(docsSiteSeo(SITE, PAGES, seo).files, "public/robots.txt")).toBe(
      "User-agent: *\nAllow: /\n\nSitemap: https://docs.acme.test/sitemap.xml\n",
    );
  });

  it("writes the web manifest with the 192 and 512 icons", () => {
    expect(
      JSON.parse(text(docsSiteSeo(SITE, PAGES, seo).files, "public/site.webmanifest")),
    ).toEqual({
      name: "Handbook",
      short_name: "Handbook",
      description: "The handbook.",
      start_url: "/",
      scope: "/",
      display: "browser",
      theme_color: "#F5F6F3",
      background_color: "#F5F6F3",
      lang: "en",
      dir: "ltr",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    });
  });

  it("asks for one card per page, the fallback card and the icons", () => {
    const { renders } = docsSiteSeo(SITE, PAGES, seo);
    // Sorted by URL: the home page, the Arabic page, then the English article.
    expect(renders.cards).toEqual([
      {
        path: "public/og/index.png",
        title: "Introduction",
        section: "Start",
        locale: "en",
        dir: "ltr",
      },
      {
        path: "public/og/ar/install.png",
        title: "التثبيت",
        section: "البداية",
        locale: "ar",
        dir: "rtl",
      },
      {
        path: "public/og/install.png",
        title: "Install",
        section: "Start",
        locale: "en",
        dir: "ltr",
      },
    ]);
    expect(renders.fallback).toEqual({
      path: "public/og/site.png",
      title: "The handbook.",
      locale: "en",
      dir: "ltr",
    });
    expect(renders.wordmark).toBe("assets/logo/dark.svg");
    expect(renders.icons).toEqual({
      from: "assets/favicon.svg",
      ico: { path: "public/favicon.ico", sizes: [16, 32, 48] },
      png: [
        { path: "public/icon-32.png", size: 32 },
        { path: "public/apple-touch-icon.png", size: 180 },
        { path: "public/icon-192.png", size: 192 },
        { path: "public/icon-512.png", size: 512 },
      ],
    });
  });

  it("writes site-relative URLs and no manifest or icons without an origin or an SVG mark", () => {
    const bare = { ...SITE, origin: "", mark: undefined };
    const { files, renders } = docsSiteSeo(bare, PAGES, seo);
    expect(files.map((file) => file.path)).not.toContain("public/site.webmanifest");
    expect(renders.icons).toBeUndefined();
    expect(head("/install", bare)).toContain("link rel=canonical href=/install");
    expect(JSON.stringify(jsonLd("/install"))).toContain("icon-512");
    expect(head("/install", bare).join("\n")).not.toContain("icon-512");
  });
});
