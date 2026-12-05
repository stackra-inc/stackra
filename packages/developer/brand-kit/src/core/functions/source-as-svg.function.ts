/**
 * Stackra file contract:
 * Purpose: `sourceAsSvg(path, bytes)`, a `brand.yaml` source as SVG text: an SVG file as it is, a PNG wrapped in an
 *          SVG of its own pixel size (an `<image>` with a `data:` URI), so every generator rasterises through resvg
 *          whichever format the developer supplied.
 * Boundary: pure apart from `Buffer`. A file that is neither SVG nor PNG throws.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, section 3.1: a PNG source is accepted where an SVG is
 *                     named).
 */
import { InvalidBrandKitError } from "#core/errors/invalid-brand-kit.error";
import { pngSize } from "#core/functions/png-size.function";

/**
 * The source as SVG text.
 *
 * @example
 * const svg = sourceAsSvg("mark.png", bytes); // <svg viewBox="0 0 1024 1024">…<image …/></svg>
 * @throws InvalidBrandKitError when the file is neither SVG nor PNG.
 */
export function sourceAsSvg(path: string, bytes: Uint8Array): string {
  if (path.toLowerCase().endsWith(".svg")) return new TextDecoder().decode(bytes);
  const size = pngSize(bytes);
  if (size === undefined) throw new InvalidBrandKitError([`${path}: neither an SVG nor a PNG`]);
  const { width, height } = size;
  const uri = `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><image width="${width}" height="${height}" href="${uri}"/></svg>`;
}
