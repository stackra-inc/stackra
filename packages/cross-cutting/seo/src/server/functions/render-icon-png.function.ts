/**
 * Stackra file contract:
 * Purpose: `renderIconPng`, a site icon (the brand mark's SVG) as a square PNG of one size: 16, 32 and 48 for
 *          `favicon.ico`, 32 for the browser tab, 180 for the Apple touch icon, 192 and 512 for the web manifest.
 *          The mark is centred on a square canvas, so a mark that is not square keeps its proportions.
 * Boundary: Node only (resvg's WebAssembly is read from its package, `startResvg`). The SVG is the caller's own asset;
 *           resvg loads no external resource (no `href` to the network) while rendering it.
 * Runtime: node
 * Governing contract: ADR 0301; STA-3788 (favicon.ico and the PNG icons from the brand mark).
 */
import { Resvg } from "@resvg/resvg-wasm";

import { startResvg } from "#server/functions/start-resvg.function";

/** The width over height of an SVG from its `viewBox`, or 1 when it has none. */
function aspectOf(svg: string): number {
  const box = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/.exec(
    svg,
  );
  const width = Number(box?.[1]);
  const height = Number(box?.[2]);
  return width > 0 && height > 0 ? width / height : 1;
}

/**
 * The square PNG of `svg` at `size` pixels.
 *
 * @example
 * const touch = await renderIconPng(readFileSync("src/assets/favicon.svg", "utf8"), 180);
 * @throws RangeError when `size` is not whole pixels from 16 to 1024.
 * @throws Error when resvg cannot start or the SVG cannot be parsed.
 */
export async function renderIconPng(svg: string, size: number): Promise<Uint8Array<ArrayBuffer>> {
  if (!Number.isInteger(size) || size < 16 || size > 1024)
    throw new RangeError("An icon is whole pixels from 16 to 1024");
  await startResvg();
  // A wide mark is fitted to the width, a tall one to the height, then centred on the square by wrapping it in an
  // outer SVG of the icon's size; the inner SVG keeps its own viewBox, so nothing is cropped.
  const aspect = aspectOf(svg);
  const width = aspect >= 1 ? size : Math.round(size * aspect);
  const height = aspect >= 1 ? Math.round(size / aspect) : size;
  // A self-closing root (`<svg … />`) keeps its slash after the new attributes.
  const inner = svg.replace(
    /<svg\b([^>]*?)(\/?)>/,
    (_match, attributes: string, close: string) =>
      `<svg${attributes.replaceAll(/\s(?:width|height|x|y)\s*=\s*["'][^"']*["']/g, "")} x="${(size - width) / 2}" y="${(size - height) / 2}" width="${width}" height="${height}"${close}>`,
  );
  const square = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${inner}</svg>`;
  const resvg = new Resvg(square, { fitTo: { mode: "width", value: size } });
  try {
    return new Uint8Array(resvg.render().asPng());
  } finally {
    resvg.free();
  }
}
