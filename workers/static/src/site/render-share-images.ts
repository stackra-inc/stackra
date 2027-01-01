/**
 * Stackra file contract:
 * Purpose: `renderShareImages`, the images the shared Figentra hosts show when a link to them is shared or bookmarked
 *          (STA-3788), drawn at build time with `@stackra/seo`'s server renderers:
 *          - `/og/figentra.png`, the Figentra share card (1200×630): the Figentra wordmark in paper with its gold bar
 *            on the stackra theme's ink, and one line about the host, set in Geist from `@stackra/tokens`. The static
 *            host's page and the registry's browse pages (workers/registry) both name it as their `og:image`;
 *          - `/favicon.ico` (16, 32, 48), `/favicon.svg`, `/icon-32.png` and `/apple-touch-icon.png` (180) from the
 *            Figentra favicon.
 * Boundary: node only, at build; reads the theme's font files and resvg's WebAssembly from node_modules, fetches
 *           nothing. Throws when an image cannot be drawn, so a build never ships a broken link.
 * Runtime: node
 * Governing contract: ADR 0284 (hosted static files); ADR 0301 (decision 7); STA-3774 (the company's mark on the shared
 *                     hosts); STA-3788.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { writeIco } from "@stackra/seo";
import { renderIconPng, renderOgImage } from "@stackra/seo/server";
import { STACKRA_THEME } from "@stackra/tokens";

import { FIGENTRA_FAVICON_SVG, FIGENTRA_WORDMARK_SVG, SHARE_CARD_PATH } from "#src/constants";
import type { SiteFile } from "#src/interfaces";

/** The card's one line about the host. */
const CARD_TITLE = "Static files and schemas for Figentra products";

/**
 * The Figentra wordmark for the dark card: the letters in paper (the page draws them in `currentColor`) and the bar in
 * the gold the page uses on dark, since an image has no CSS to colour it.
 */
const wordmarkOnInk = (): string =>
  FIGENTRA_WORDMARK_SVG.replace(
    'fill="currentColor"',
    `fill="${STACKRA_THEME.colors.background.hexLight}"`,
  ).replace('fill="#79520A"', 'fill="#C99A3C"');

/**
 * The share card and icons of the shared hosts.
 *
 * @example
 * writeSite(outDir, [...planSite(latest, releases), ...(await renderShareImages())]);
 * @throws Error when the fonts cannot be read or an image cannot be drawn.
 */
export async function renderShareImages(): Promise<SiteFile[]> {
  const require = createRequire(import.meta.url);
  const font = (file: string): Uint8Array =>
    readFileSync(require.resolve(`@stackra/tokens/fonts/raster/${file}`));
  const card = await renderOgImage(
    {
      template: "site",
      width: 1200,
      height: 630,
      title: CARD_TITLE,
      siteName: "Figentra",
      dir: "ltr",
      // The stackra theme: ink card (its foreground) with paper text (its background).
      brand: {
        accent: { hexLight: STACKRA_THEME.colors.foreground.hexLight },
        "accent-foreground": { hexLight: STACKRA_THEME.colors.background.hexLight },
      },
      logo: "",
      wordmark: wordmarkOnInk(),
      typeface: { latin: "Geist", arabic: "IBM Plex Sans Arabic" },
    },
    {
      fonts: [
        { name: "Geist", data: font("Geist-Regular.ttf"), weight: 400, style: "normal" },
        { name: "Geist", data: font("Geist-Bold.ttf"), weight: 700, style: "normal" },
        {
          name: "IBM Plex Sans Arabic",
          data: font("IBMPlexSansArabic-Regular.ttf"),
          weight: 400,
          style: "normal",
        },
      ],
    },
  );
  const ico = [];
  for (const size of [16, 32, 48])
    ico.push({ size, png: await renderIconPng(FIGENTRA_FAVICON_SVG, size) });
  return [
    { path: SHARE_CARD_PATH, body: card },
    { path: "/favicon.ico", body: writeIco(ico) },
    { path: "/favicon.svg", body: `${FIGENTRA_FAVICON_SVG}\n` },
    { path: "/icon-32.png", body: await renderIconPng(FIGENTRA_FAVICON_SVG, 32) },
    { path: "/apple-touch-icon.png", body: await renderIconPng(FIGENTRA_FAVICON_SVG, 180) },
  ];
}
