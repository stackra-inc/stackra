/**
 * Stackra file contract:
 * Purpose: unit tests of `renderDocsSiteImages` (STA-3788) with the real renderers and the theme's real fonts: every
 *          share card (English, Arabic right to left, the fallback) is a 1200×630 PNG of a sane size, `favicon.ico`
 *          holds the 16, 32 and 48 images, each PNG icon is its stated square size, a second run draws nothing (the
 *          cache), a changed title draws only that card, and a card that cannot be drawn becomes the fallback card
 *          with a `docs_share_card_fallback` warning.
 * Boundary: test only; writes a site under a temporary folder; no network (fonts from `@stackra/tokens`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0301 (decision 7); STA-3788.
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { renderOgImage } from "@stackra/seo/server";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import type { DocsSiteRenders } from "#core/types/docs-site-renders.type";
import { renderDocsSiteImages } from "#node/functions/render-docs-site-images.function";

/** The title the mocked renderer refuses, standing in for a card the layout engine cannot draw. */
const { BROKEN } = vi.hoisted(() => ({ BROKEN: "this card cannot be drawn" }));

// The real renderer, except for the one title above.
vi.mock("@stackra/seo/server", async (importOriginal) => {
  const real = await importOriginal<{ readonly renderOgImage: typeof renderOgImage }>();
  return {
    ...real,
    renderOgImage: (
      card: Parameters<typeof renderOgImage>[0],
      options: Parameters<typeof renderOgImage>[1],
    ) =>
      card.title === BROKEN
        ? Promise.reject(new Error("layout failed"))
        : real.renderOgImage(card, options),
  };
});

/** A brand mark and a wordmark, as a docs site's assets hold them. */
const MARK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3.5" fill="#1C1E21"/><path fill="#E2E9F0" d="M4 4h8v2H4z"/></svg>';
const WORDMARK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 129"><path fill="#E2E9F0" d="M0 0h440v129H0z"/></svg>';

/** The English home page's card and an Arabic page's card. */
const HOME_CARD = {
  path: "public/og/index.png",
  title: "Introduction",
  section: "Start",
  locale: "en",
  dir: "ltr",
} as const;
const AR_CARD = {
  path: "public/og/ar/install.png",
  title: "التثبيت",
  section: "البداية",
  locale: "ar",
  dir: "rtl",
} as const;

/** What the emitter asks for. */
const RENDERS: DocsSiteRenders = {
  siteName: "Handbook",
  wordmark: "assets/logo/dark.svg",
  fallback: { path: "public/og/site.png", title: "The handbook.", locale: "en", dir: "ltr" },
  cards: [HOME_CARD, AR_CARD],
  icons: {
    from: "assets/favicon.svg",
    ico: { path: "public/favicon.ico", sizes: [16, 32, 48] },
    png: [
      { path: "public/icon-32.png", size: 32 },
      { path: "public/apple-touch-icon.png", size: 180 },
    ],
  },
};

/** The same renders without the icons, for the card-only cases. */
const CARDS_ONLY: DocsSiteRenders = {
  siteName: RENDERS.siteName,
  wordmark: "assets/logo/dark.svg",
  fallback: RENDERS.fallback,
  cards: RENDERS.cards,
};

/** A fresh site folder and its source assets. */
function folders(): { out: string; resolve: (from: string) => string } {
  const root = mkdtempSync(join(tmpdir(), "docs-images-"));
  mkdirSync(join(root, "src", "assets", "logo"), { recursive: true });
  writeFileSync(join(root, "src", "assets", "favicon.svg"), MARK);
  writeFileSync(join(root, "src", "assets", "logo", "dark.svg"), WORDMARK);
  return { out: join(root, "site"), resolve: (from) => join(root, "src", from) };
}

/** The width and height a PNG's IHDR chunk records. */
function sizeOf(png: Uint8Array): [number, number] {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return [view.getUint32(16), view.getUint32(20)];
}

describe("renderDocsSiteImages", () => {
  it("draws every card at 1200×630 and every icon at its size", async () => {
    const { out, resolve } = folders();
    const result = await renderDocsSiteImages(out, RENDERS, resolve);
    expect(result.warnings).toEqual([]);
    expect(result.drawn).toEqual([
      "public/apple-touch-icon.png",
      "public/favicon.ico",
      "public/icon-32.png",
      "public/og/ar/install.png",
      "public/og/index.png",
      "public/og/site.png",
    ]);
    for (const card of ["public/og/site.png", "public/og/index.png", "public/og/ar/install.png"]) {
      const png = readFileSync(join(out, card));
      expect(sizeOf(png), card).toEqual([1200, 630]);
      // A drawn card (text, wordmark) is more than a flat fill and well under a megabyte.
      expect(png.length, card).toBeGreaterThan(5000);
      expect(png.length, card).toBeLessThan(1_000_000);
    }
    expect(sizeOf(readFileSync(join(out, "public/apple-touch-icon.png")))).toEqual([180, 180]);
    expect(sizeOf(readFileSync(join(out, "public/icon-32.png")))).toEqual([32, 32]);
    const ico = readFileSync(join(out, "public/favicon.ico"));
    expect([ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([1, 3]);
    expect([ico[6], ico[22], ico[38]]).toEqual([16, 32, 48]);
  });

  it("draws nothing again for unchanged inputs, and only the card whose title changed", async () => {
    const { out, resolve } = folders();
    await renderDocsSiteImages(out, RENDERS, resolve);
    const again = await renderDocsSiteImages(out, RENDERS, resolve);
    expect(again.drawn).toEqual([]);
    expect(again.owned).toHaveLength(6);
    const changed = await renderDocsSiteImages(
      out,
      { ...RENDERS, cards: [{ ...HOME_CARD, title: "Welcome" }, AR_CARD] },
      resolve,
    );
    expect(changed.drawn).toEqual(["public/og/index.png"]);
  });

  it("gives a card that cannot be drawn the fallback card, with a warning", async () => {
    const { out, resolve } = folders();
    const result = await renderDocsSiteImages(
      out,
      {
        ...CARDS_ONLY,
        cards: [{ path: "public/og/broken.png", title: BROKEN, locale: "en", dir: "ltr" }],
      },
      resolve,
    );
    expect(result.warnings.map((warning) => [warning.code, warning.file])).toEqual([
      ["docs_share_card_fallback", "public/og/broken.png"],
    ]);
    const card = readFileSync(join(out, "public/og/broken.png"));
    expect(card.equals(readFileSync(join(out, "public/og/site.png")))).toBe(true);
    // A fallback copy is not the card: the next run tries to draw it again.
    expect((await renderDocsSiteImages(out, { ...CARDS_ONLY, cards: [] }, resolve)).drawn).toEqual(
      [],
    );
  });
});
