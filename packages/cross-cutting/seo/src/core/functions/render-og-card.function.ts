/**
 * Stackra file contract:
 * Purpose: `renderOgCard`, the one pipeline from an Open Graph card to PNG bytes: check the size, take the fonts the
 *          caller passed (a build that has the design system's files, STA-3788) or load the fetched defaults, lay the
 *          card's element tree out to SVG, then rasterise it at the card's width.
 * Boundary: internal. The layout and rasterising engines are passed in, because each runtime loads its WebAssembly
 *           differently (`./server` reads the files, `./worker` imports them as modules); the steps are the same.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 7); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import type { Duration } from "@stackra/contracts";

import type { OgCard } from "#contracts/types/og-card.type";
import type { OgFont } from "#contracts/types/og-font.type";
import { loadOgFonts } from "#core/functions/load-og-fonts.function";
import { ogCardTree } from "#core/functions/og-card-tree.function";

/**
 * The PNG of `card`.
 *
 * @param layout - lays an element tree out to SVG (satori).
 * @param rasterize - turns SVG into PNG bytes at a width (resvg).
 * @param fonts - the faces to set the card in; when left out, the default faces are fetched (`loadOgFonts`).
 * @param fontTimeout - how long one default-font fetch waits (`SeoConfig.og.fontTimeout`); the default when left out.
 * @throws RangeError when the size is not whole pixels from 200 to 4096.
 * @throws Error when a font cannot be fetched or an engine fails.
 */
export async function renderOgCard(
  card: OgCard,
  layout: (
    tree: ReturnType<typeof ogCardTree>,
    options: {
      width: number;
      height: number;
      fonts: {
        name: string;
        data: ArrayBuffer;
        weight: OgFont["weight"];
        style: OgFont["style"];
      }[];
    },
  ) => Promise<string>,
  rasterize: (svg: string, width: number) => Uint8Array,
  fonts?: readonly OgFont[],
  fontTimeout?: Duration,
): Promise<Uint8Array<ArrayBuffer>> {
  for (const side of [card.width, card.height]) {
    if (!Number.isInteger(side) || side < 200 || side > 4096) {
      throw new RangeError("An Open Graph card is whole pixels from 200 to 4096 on each side");
    }
  }
  // Supplied faces win: a build renders from local files and never touches the network.
  // The layout engine reads an ArrayBuffer; a file read as a Node Buffer (a view on a shared pool) is copied out.
  const faces = (fonts ?? (await loadOgFonts(fontTimeout))).map((face) => ({
    name: face.name,
    data: face.data instanceof ArrayBuffer ? face.data : new Uint8Array(face.data).buffer,
    weight: face.weight,
    style: face.style,
  }));
  const svg = await layout(ogCardTree(card), {
    width: card.width,
    height: card.height,
    fonts: faces,
  });
  return new Uint8Array(rasterize(svg, card.width));
}
