/**
 * Stackra file contract:
 * Purpose: `svgDataUri(svg)`, an SVG document as a base64 `data:` URI, so a composed slot can place a source mark as
 *          an `<image>` without merging its XML (no id clashes, no parsing).
 * Boundary: pure apart from `Buffer`; resvg reads nested SVG and PNG `data:` images and loads nothing else.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D9: composition by wrapper SVG).
 */

/**
 * The `data:` URI of an SVG document.
 *
 * @example
 * `<image href="${svgDataUri(mark)}" width="614" height="614"/>`;
 */
export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
