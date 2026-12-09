/**
 * Stackra file contract:
 * Purpose: `headTags`, the full `<head>` of one page from its resolved SEO (`resolveSeo`) and the extras the chain
 *          does not carry (`HeadOptions`): the title, description and robots tags, the canonical link and the hreflang
 *          alternates, Open Graph (type, site name, title, description, URL, locale and its alternates, the image with
 *          its size, alt text and type), the X (Twitter) card, `theme-color` for light and dark, and each JSON-LD
 *          block. Every surface (a React Router `meta()` export, a static Worker page) writes its head from this one
 *          list, so no head is written by hand.
 * Boundary: a pure function. A field with no value writes no tag: no empty `content`, no `og:image:alt` without an
 *           image. JSON-LD text comes from the resolved head, which `serializeJsonLd` already escaped. Values are
 *           returned as they are; the renderer escapes them (`renderHeadTags` for HTML, React for JSX).
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decisions 4 and 7); the Open Graph protocol; X cards markup; STA-3788.
 */
import { ogLocale } from "#core/functions/og-locale.function";
import type { HeadOptions } from "#core/types/head-options.type";
import type { HeadTag } from "#core/types/head-tag.type";
import type { ResolvedSeo } from "#core/types/resolved-seo.type";

/** A `<meta name>` tag. */
const named = (name: string, content: string): HeadTag => ({
  tag: "meta",
  attributes: { name, content },
});

/** A `<meta property>` tag (Open Graph). */
const property = (key: string, content: string): HeadTag => ({
  tag: "meta",
  attributes: { property: key, content },
});

/**
 * The head of one page, in the order a crawler reads it best: title and description first, the canonical link, the
 * alternates, Open Graph, the X card, the theme colours, then the structured data.
 *
 * @example
 * const seo = resolveSeo([defaults, page], site, config);
 * headTags(seo, { locale: "en", image: { width: 1200, height: 630, alt: seo.title }, themeColor: "#0B0D0F" });
 * @param seo - the page's resolved head.
 * @param options - the locale, the share image's facts, the X card and the theme colours.
 */
export function headTags(seo: ResolvedSeo, options: HeadOptions = {}): HeadTag[] {
  const tags: HeadTag[] = [{ tag: "title", attributes: {}, text: seo.title }];
  if (seo.description !== undefined && seo.description !== "")
    tags.push(named("description", seo.description));
  if (seo.noindex) tags.push(named("robots", "noindex, nofollow"));
  tags.push({ tag: "link", attributes: { rel: "canonical", href: seo.canonical } });
  for (const [hreflang, href] of Object.entries(seo.alternates))
    tags.push({ tag: "link", attributes: { rel: "alternate", hreflang, href } });

  // Open Graph: what a link preview on Facebook, LinkedIn, Slack, WhatsApp or iMessage shows.
  tags.push(
    property("og:type", seo.type),
    property("og:site_name", seo.siteName),
    property("og:title", seo.title),
  );
  if (seo.description !== undefined && seo.description !== "")
    tags.push(property("og:description", seo.description));
  tags.push(property("og:url", seo.canonical));
  if (options.locale !== undefined) tags.push(property("og:locale", ogLocale(options.locale)));
  for (const code of options.localeAlternates ?? [])
    if (code !== options.locale) tags.push(property("og:locale:alternate", ogLocale(code)));
  const image = seo.image;
  if (image !== undefined && image !== "") {
    tags.push(property("og:image", image));
    if (image.startsWith("https://")) tags.push(property("og:image:secure_url", image));
    if (options.image?.type !== undefined) tags.push(property("og:image:type", options.image.type));
    if (options.image?.width !== undefined)
      tags.push(property("og:image:width", String(options.image.width)));
    if (options.image?.height !== undefined)
      tags.push(property("og:image:height", String(options.image.height)));
    if (options.image?.alt !== undefined && options.image.alt !== "")
      tags.push(property("og:image:alt", options.image.alt));
  }

  // The X card: a large image when the page has one, unless the caller asks for the small summary.
  const card =
    options.twitter?.card ??
    (image === undefined || image === "" ? "summary" : "summary_large_image");
  tags.push(named("twitter:card", card), named("twitter:title", seo.title));
  if (seo.description !== undefined && seo.description !== "")
    tags.push(named("twitter:description", seo.description));
  if (image !== undefined && image !== "") {
    tags.push(named("twitter:image", image));
    if (options.image?.alt !== undefined && options.image.alt !== "")
      tags.push(named("twitter:image:alt", options.image.alt));
  }
  if (options.twitter?.site !== undefined) tags.push(named("twitter:site", options.twitter.site));
  if (options.twitter?.creator !== undefined)
    tags.push(named("twitter:creator", options.twitter.creator));

  // The browser chrome colour; two tags with media queries follow the reader's colour scheme.
  const theme = options.themeColor;
  if (typeof theme === "string") tags.push(named("theme-color", theme));
  else if (theme !== undefined)
    tags.push(
      {
        tag: "meta",
        attributes: {
          name: "theme-color",
          media: "(prefers-color-scheme: light)",
          content: theme.light,
        },
      },
      {
        tag: "meta",
        attributes: {
          name: "theme-color",
          media: "(prefers-color-scheme: dark)",
          content: theme.dark,
        },
      },
    );

  for (const block of seo.jsonLd)
    tags.push({ tag: "script", attributes: { type: "application/ld+json" }, text: block });
  return tags;
}
