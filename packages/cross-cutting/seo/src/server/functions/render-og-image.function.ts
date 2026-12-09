/**
 * Stackra file contract:
 * Purpose: `renderOgImage`, the Open Graph image of a card on a server runtime: the card laid out by satori and
 *          rasterised to PNG by resvg, with resvg's WebAssembly read from its package once per process. Satori is
 *          loaded through `require` (its CommonJS build): its ES build starts yoga and HarfBuzz through `__dirname`,
 *          which an ES module on Node does not have, so importing it throws (found by STA-3788's build run). A build that
 *          must not touch the network (a docs site's share cards, STA-3788) passes its own font faces.
 * Boundary: Node only: it reads the WebAssembly file through `node:fs`. A Cloudflare Worker cannot compile
 *           WebAssembly from bytes; there the `OgRenderer` port with `SatoriOgRendererDriver` (`./worker`) renders the
 *           same card. A failed start is forgotten, so the next call tries again.
 * Runtime: node
 * Governing contract: ADR 0301 (decision 7); ADR 0127 2026-10-24 note (`./server` entry); STA-3788; ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { createRequire } from "node:module";

import { Resvg } from "@resvg/resvg-wasm";
import type { Duration } from "@stackra/contracts";
import type Satori from "satori";

import type { OgCard } from "#contracts/types/og-card.type";
import type { OgFont } from "#contracts/types/og-font.type";
import { renderOgCard } from "#core/functions/render-og-card.function";
import { startResvg } from "#server/functions/start-resvg.function";

/** satori's layout function, from its CommonJS build, loaded on the first card. */
let layoutEngine: typeof Satori | undefined;

/** satori, loaded once per process. */
function satori(): typeof Satori {
  layoutEngine ??= (createRequire(import.meta.url)("satori") as { readonly default: typeof Satori })
    .default;
  return layoutEngine;
}

/**
 * The PNG of `card`.
 *
 * @example
 * const png = await renderOgImage({ template: OgKind.Site, width: 1200, height: 630, title, siteName, dir, brand, logo });
 * return new Response(png, { headers: { "Content-Type": "image/png" } });
 * @param options.fonts - the faces to set the card in (TTF, OTF or WOFF); the defaults are fetched when left out.
 * @param options.fontTimeout - how long one default-font fetch waits for its host (`SeoConfig.og.fontTimeout`); five
 *                              seconds when left out.
 * @throws RangeError when the card size is not whole pixels from 200 to 4096.
 * @throws Error when resvg cannot start, a font cannot be fetched or the card cannot be laid out.
 */
export async function renderOgImage(
  card: OgCard,
  options: {
    readonly fonts?: readonly OgFont[] | undefined;
    readonly fontTimeout?: Duration | undefined;
  } = {},
): Promise<Uint8Array<ArrayBuffer>> {
  await startResvg();
  return renderOgCard(
    card,
    (tree, layout) => satori()(tree as Parameters<ReturnType<typeof satori>>[0], layout),
    (svg, width) => {
      const resvg = new Resvg(svg, { fitTo: { mode: "width", value: width } });
      try {
        return resvg.render().asPng();
      } finally {
        resvg.free();
      }
    },
    options.fonts,
    options.fontTimeout,
  );
}
