/**
 * Stackra file contract:
 * Purpose: `pageMeta`, the share and search head of one registry browser page (STA-3788), built from `@stackra/seo`
 *          (`resolveSeo`, `headTags`, `renderHeadTags`) rather than hand-written tags: the title, description (the page's
 *          own, else the registry's tagline in the page's language), canonical link on the registry host, hreflang
 *          alternates for English and Arabic, Open Graph (site name, locale and its alternate, the Figentra share card
 *          the static host serves at 1200×630), the X large-image card, `theme-color` for light and dark, and the
 *          Figentra favicon inline. An error page (status 400 or more) is `noindex`.
 * Boundary: pure; returns HTML for the shell's `<head>`. Every value is escaped by `renderHeadTags`; the favicon is a
 *           `data:` URL, so the page still makes no request (its CSP allows `img-src data:`).
 * Runtime: worker
 * Governing contract: ADR 0301 (the SEO chain); ADR 0453; STA-3774 (the Figentra Registry); STA-3788.
 */
import { headTags, renderHeadTags, resolveSeo } from "@stackra/seo/head";

import { localePath } from "#src/browse/locale-path";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import { FIGENTRA_FAVICON_SVG } from "#src/constants/figentra-favicon-svg.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { PageMetaInput } from "#src/interfaces/page-meta-input.interface";

/** The Figentra share card, drawn at build time by the static host (workers/static) and served from it. */
const SHARE_CARD = "https://static.figentra.com/og/figentra.png";

/**
 * The browser chrome colours: the stackra theme's page background in light and dark (paper and ink,
 * packages/design-system/tokens), copied because the Worker bundles no theme.
 */
const THEME_COLOR = { light: "#F5F6F3", dark: "#0B0D0F" } as const;

/**
 * The head HTML of one page.
 *
 * @example
 * pageMeta({ locale: "en", title: "Figentra Registry", path: "/", host: "npm.figentra.com", status: 200 });
 */
export function pageMeta(input: PageMetaInput): string {
  const text = BROWSE_MESSAGES[input.locale];
  const origin = `https://${input.host}`;
  const url = (locale: BrowseLocale): string => `${origin}${localePath(locale, input.path)}`;
  const description =
    input.description === undefined || input.description === null || input.description === ""
      ? text.tagline
      : input.description;
  const seo = resolveSeo(
    [{ title: input.title, description, image: SHARE_CARD, type: "website" }],
    {
      name: BROWSE_MESSAGES.en.title,
      canonical: url(input.locale),
      alternates: { en: url("en"), ar: url("ar"), "x-default": url("en") },
      image: SHARE_CARD,
      indexable: input.status < 400,
    },
    // Callers compose the full title, so the template adds nothing.
    { titleTemplate: "%s", hreflang: true, jsonLd: false },
  );
  const head = renderHeadTags(
    headTags(seo, {
      locale: input.locale,
      localeAlternates: ["en", "ar"],
      image: { width: 1200, height: 630, alt: text.title, type: "image/png" },
      themeColor: THEME_COLOR,
    }),
  );
  const icon = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(FIGENTRA_FAVICON_SVG)}">`;
  return `${head}\n${icon}`;
}
