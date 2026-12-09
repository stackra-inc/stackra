/**
 * Stackra file contract:
 * Purpose: unit tests of `headTags`: the full head of a page in order (title, description, canonical, hreflang
 *          alternates, Open Graph with the locale and the image facts, the X large-image card, light and dark
 *          theme colours, JSON-LD), the robots tag of a noindex page, the small card and no image tags without an
 *          image, one theme colour, and no empty tag for a missing description.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decisions 4 and 7); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { headTags } from "#core/functions/head-tags.function";
import type { ResolvedSeo } from "#core/types/resolved-seo.type";

/** A docs page's resolved head. */
const SEO: ResolvedSeo = {
  title: "Install · Acme Docs",
  description: "Install the Acme CLI.",
  canonical: "https://docs.acme.test/install",
  alternates: {
    en: "https://docs.acme.test/install",
    ar: "https://docs.acme.test/ar/install",
    "x-default": "https://docs.acme.test/install",
  },
  image: "https://docs.acme.test/og/install.png",
  type: "article",
  noindex: false,
  siteName: "Acme Docs",
  jsonLd: ['{"@context":"https://schema.org","@type":"TechArticle"}'],
};

/** The tags as `tag attr=value…` lines, so an assertion reads like the head. */
const lines = (tags: ReturnType<typeof headTags>): string[] =>
  tags.map(
    (tag) =>
      `${tag.tag}${Object.entries(tag.attributes)
        .map(([key, value]) => ` ${key}=${value}`)
        .join("")}${tag.text === undefined ? "" : ` | ${tag.text}`}`,
  );

describe("headTags", () => {
  it("writes the full head of a page in order", () => {
    expect(
      lines(
        headTags(SEO, {
          locale: "en",
          localeAlternates: ["en", "ar"],
          image: { width: 1200, height: 630, alt: "Install", type: "image/png" },
          twitter: { site: "@acme" },
          themeColor: { light: "#F5F6F3", dark: "#0B0D0F" },
        }),
      ),
    ).toEqual([
      "title | Install · Acme Docs",
      "meta name=description content=Install the Acme CLI.",
      "link rel=canonical href=https://docs.acme.test/install",
      "link rel=alternate hreflang=en href=https://docs.acme.test/install",
      "link rel=alternate hreflang=ar href=https://docs.acme.test/ar/install",
      "link rel=alternate hreflang=x-default href=https://docs.acme.test/install",
      "meta property=og:type content=article",
      "meta property=og:site_name content=Acme Docs",
      "meta property=og:title content=Install · Acme Docs",
      "meta property=og:description content=Install the Acme CLI.",
      "meta property=og:url content=https://docs.acme.test/install",
      "meta property=og:locale content=en_US",
      "meta property=og:locale:alternate content=ar_AR",
      "meta property=og:image content=https://docs.acme.test/og/install.png",
      "meta property=og:image:secure_url content=https://docs.acme.test/og/install.png",
      "meta property=og:image:type content=image/png",
      "meta property=og:image:width content=1200",
      "meta property=og:image:height content=630",
      "meta property=og:image:alt content=Install",
      "meta name=twitter:card content=summary_large_image",
      "meta name=twitter:title content=Install · Acme Docs",
      "meta name=twitter:description content=Install the Acme CLI.",
      "meta name=twitter:image content=https://docs.acme.test/og/install.png",
      "meta name=twitter:image:alt content=Install",
      "meta name=twitter:site content=@acme",
      "meta name=theme-color media=(prefers-color-scheme: light) content=#F5F6F3",
      "meta name=theme-color media=(prefers-color-scheme: dark) content=#0B0D0F",
      'script type=application/ld+json | {"@context":"https://schema.org","@type":"TechArticle"}',
    ]);
  });

  it("keeps a noindex page out of search", () => {
    expect(lines(headTags({ ...SEO, noindex: true }))).toContain(
      "meta name=robots content=noindex, nofollow",
    );
    expect(lines(headTags(SEO)).some((line) => line.includes("robots"))).toBe(false);
  });

  it("writes the small card and no image tag for a page with no image", () => {
    const tags = lines(headTags({ ...SEO, image: undefined }, { image: { alt: "unused" } }));
    expect(tags).toContain("meta name=twitter:card content=summary");
    expect(tags.some((line) => line.includes("image"))).toBe(false);
  });

  it("writes one theme colour for both schemes", () => {
    expect(lines(headTags(SEO, { themeColor: "#0B0D0F" }))).toContain(
      "meta name=theme-color content=#0B0D0F",
    );
  });

  it("writes no empty description, no http secure URL and no locale it was not given", () => {
    const tags = lines(
      headTags({ ...SEO, description: "", image: "http://docs.acme.test/og.png", alternates: {} }),
    );
    expect(tags.some((line) => line.includes("description"))).toBe(false);
    expect(tags.some((line) => line.includes("secure_url"))).toBe(false);
    expect(tags.some((line) => line.includes("og:locale"))).toBe(false);
    expect(tags.some((line) => line.includes("alternate"))).toBe(false);
  });
});
