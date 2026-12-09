/**
 * Stackra file contract:
 * Purpose: `renderDocsSiteImages`, the binary half of a generated Fumadocs site's share layer (STA-3788), drawn at
 *          build time by `@stackra/seo`'s server renderers in the Stackra theme:
 *          - a 1200×630 share card per page: the site's wordmark, the page's section and title, ink on paper's dark
 *            twin (the stackra theme's foreground and background from `@stackra/tokens`), set in the theme's own
 *            faces (Geist and IBM Plex Sans Arabic, the TTF builds `@stackra/tokens/fonts/raster/` ships), laid out
 *            right to left for an Arabic page;
 *          - the fallback card (the site's name and description), drawn first and copied to any page whose own card
 *            cannot be drawn, so every `og:image` resolves;
 *          - `favicon.ico` (16, 32, 48) and the PNG icons (32, 180, 192, 512) from the brand mark.
 *          Nothing is fetched: fonts, wordmark and mark are local files. A file whose inputs did not change since the
 *          last run (`.og-cache.json` beside the site, keyed by a hash of the card, the renderer version and the
 *          artwork) is not drawn again.
 * Boundary: writes only under `out` (the site folder) at the paths the emitter named, and the cache file. A card that
 *           fails becomes the fallback card with a warning (`docs_share_card_fallback`); a fallback card or an icon
 *           that fails throws, because the site would ship a broken `og:image` or icon link.
 * Runtime: node
 * Governing contract: ADR 0301 (decision 7: the derived Open Graph image); ADR 0302 (the stackra theme: colours and
 *                     type stacks); ADR 0514 (the Fumadocs site); STA-3788.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { writeIco } from "@stackra/seo";
import type { OgCard, OgFont } from "@stackra/seo/contracts";
import { renderIconPng, renderOgImage } from "@stackra/seo/server";
import { STACKRA_THEME } from "@stackra/tokens";

import { SHARE_CARD } from "#core/constants/share-card.constant";
import type { DocsShareCard } from "#core/types/docs-share-card.type";
import type { DocsSiteRenders } from "#core/types/docs-site-renders.type";
import type { GenError } from "#core/types/gen-error.type";

/** Bump to redraw every cached card and icon after a layout or renderer change (in `@stackra/seo` too: its card tree is not part of the key). */
const RENDERER_VERSION = 3;

/** The cache of what each drawn file was drawn from, beside the site's files (a dotfile gen never prunes). */
const CACHE_FILE = ".og-cache.json";

/** The theme's faces, as `@stackra/tokens` ships their TTF builds. */
const FACES = [
  { name: "Geist", file: "Geist-Regular.ttf", weight: 400 },
  { name: "Geist", file: "Geist-Bold.ttf", weight: 700 },
  { name: "IBM Plex Sans Arabic", file: "IBMPlexSansArabic-Regular.ttf", weight: 400 },
  { name: "IBM Plex Sans Arabic", file: "IBMPlexSansArabic-Bold.ttf", weight: 700 },
] as const;

/** The families the cards name, matching `FACES`. */
const TYPEFACE = Object.freeze({ latin: "Geist", arabic: "IBM Plex Sans Arabic" });

/** The theme's faces, read from `@stackra/tokens`. */
function themeFonts(): OgFont[] {
  const require = createRequire(import.meta.url);
  return FACES.map((face) => ({
    name: face.name,
    data: readFileSync(require.resolve(`@stackra/tokens/fonts/raster/${face.file}`)),
    weight: face.weight,
    style: "normal" as const,
  }));
}

/** A short hash of `text`. */
const hash = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 32);

/**
 * Draws the share cards and icons of `renders` under `out`.
 *
 * @param out - the site folder (`<member>/.stackra/site`).
 * @param renders - what the emitter asked for.
 * @param resolve - the absolute path of a source file the renders name (the wordmark, the brand mark).
 * @returns the paths drawn this run (relative to `out`), every path the renders own, and the warnings.
 * @throws Error when the fallback card or an icon cannot be drawn.
 * @example
 * const { drawn, owned } = await renderDocsSiteImages(join(root, ".stackra/site"), site.renders, resolve);
 */
export async function renderDocsSiteImages(
  out: string,
  renders: DocsSiteRenders,
  resolve: (from: string) => string,
): Promise<{ readonly drawn: string[]; readonly owned: string[]; readonly warnings: GenError[] }> {
  const cachePath = join(out, CACHE_FILE);
  let cache: Record<string, string> = {};
  try {
    cache = existsSync(cachePath)
      ? (JSON.parse(readFileSync(cachePath, "utf8")) as Record<string, string>)
      : {};
  } catch {
    cache = {};
  }
  const next: Record<string, string> = {};
  const drawn: string[] = [];
  const warnings: GenError[] = [];
  const write = (path: string, bytes: Uint8Array): void => {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), bytes);
    drawn.push(path);
  };
  // Skip a file whose inputs are unchanged and which is still on disk.
  const fresh = (path: string, key: string): boolean => {
    next[path] = key;
    return cache[path] === key && existsSync(join(out, path));
  };

  const wordmark =
    renders.wordmark === undefined ? undefined : readFileSync(resolve(renders.wordmark), "utf8");
  // The stackra theme: the card is the dark surface (the theme's ink foreground) with paper text.
  const brand = {
    accent: { hexLight: STACKRA_THEME.colors.foreground.hexLight },
    "accent-foreground": { hexLight: STACKRA_THEME.colors.background.hexLight },
  };
  let fonts: OgFont[] | undefined;
  const cardOf = (card: DocsShareCard): OgCard => ({
    template: "page",
    width: SHARE_CARD.width,
    height: SHARE_CARD.height,
    title: card.title,
    siteName: renders.siteName,
    dir: card.dir,
    brand,
    logo: "",
    ...(card.section === undefined ? {} : { section: card.section }),
    ...(wordmark === undefined ? {} : { wordmark }),
    typeface: TYPEFACE,
  });
  const keyOf = (card: DocsShareCard): string =>
    hash(JSON.stringify([RENDERER_VERSION, cardOf(card), card.locale]));
  const draw = async (card: DocsShareCard): Promise<Uint8Array> => {
    fonts ??= themeFonts();
    return renderOgImage(cardOf(card), { fonts });
  };

  // The fallback card first: a page whose own card fails gets a copy of it.
  let fallback: Uint8Array | undefined;
  const fallbackKey = keyOf(renders.fallback);
  if (fresh(renders.fallback.path, fallbackKey))
    fallback = readFileSync(join(out, renders.fallback.path));
  else {
    fallback = await draw(renders.fallback);
    write(renders.fallback.path, fallback);
  }

  for (const card of renders.cards) {
    const key = keyOf(card);
    if (fresh(card.path, key)) continue;
    try {
      write(card.path, await draw(card));
    } catch (error) {
      write(card.path, fallback);
      // A copy of the fallback card is not this card: the next run tries again.
      next[card.path] = `fallback:${key}`;
      warnings.push({
        code: "docs_share_card_fallback",
        file: card.path,
        line: 0,
        column: 0,
        subject: card.title,
        message: `the share card of "${card.title}" could not be drawn (${error instanceof Error ? error.message : String(error)}), so the page shares the site's card`,
        fix: "shorten the page title or remove characters the theme's fonts cannot set, then build again",
        severity: "warning",
      });
    }
  }

  if (renders.icons !== undefined) {
    const svg = readFileSync(resolve(renders.icons.from), "utf8");
    const art = hash(svg);
    const icoKey = hash(JSON.stringify([RENDERER_VERSION, art, renders.icons.ico.sizes]));
    if (!fresh(renders.icons.ico.path, icoKey)) {
      const images = [];
      for (const size of renders.icons.ico.sizes)
        images.push({ size, png: await renderIconPng(svg, size) });
      write(renders.icons.ico.path, writeIco(images));
    }
    for (const icon of renders.icons.png) {
      if (fresh(icon.path, hash(JSON.stringify([RENDERER_VERSION, art, icon.size])))) continue;
      write(icon.path, await renderIconPng(svg, icon.size));
    }
  }

  writeFileSync(cachePath, `${JSON.stringify(next, null, 2)}\n`);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts arrays built here; toSorted is ES2023 and the base lib is ES2022
  return { drawn: drawn.sort(), owned: Object.keys(next).sort(), warnings };
}
