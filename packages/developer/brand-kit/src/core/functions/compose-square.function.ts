/**
 * Stackra file contract:
 * Purpose: `composeSquare(options)`, a square wrapper SVG that places one source (the mark) centred at a share of the
 *          side, on a colour or on transparent, optionally as a one-colour silhouette (an alpha mask filled with one
 *          colour). Every composed icon (app, adaptive, maskable, monochrome, splash) is one of these.
 * Boundary: pure; writes SVG text, rasterises nothing. The source keeps its aspect ratio inside its box.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D2 and D9).
 */
import { svgDataUri } from "#core/functions/svg-data-uri.function";

/** What to compose. */
interface SquareOptions {
  /** The canvas side, in user units (the renderer scales). */
  readonly size: number;
  /** The source SVG text. */
  readonly art: string;
  /** The art box as a share of the side (0.1 to 1). */
  readonly share: number;
  /** A background colour; absent: transparent. */
  readonly background?: string;
  /** Fill the art's shape with this one colour (its alpha kept). */
  readonly silhouette?: string;
}

/** Rounds to 3 decimals, so the text (and the hash) does not depend on float noise. */
const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The composed SVG.
 *
 * @example
 * composeSquare({ size: 1024, art: mark, share: 0.6, background: "#1C1E21" });
 */
export function composeSquare(options: SquareOptions): string {
  const { size, art, share, background, silhouette } = options;
  const side = round(size * share);
  const at = round((size - side) / 2);
  const fill =
    background === undefined ? "" : `<rect width="${size}" height="${size}" fill="${background}"/>`;
  // feFlood + feComposite "in" SourceAlpha: the art's coverage, painted in one colour.
  const filter =
    silhouette === undefined
      ? ""
      : `<filter id="s" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feFlood flood-color="${silhouette}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
  const use = silhouette === undefined ? "" : ' filter="url(#s)"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${fill}${filter}<image x="${at}" y="${at}" width="${side}" height="${side}" preserveAspectRatio="xMidYMid meet" href="${svgDataUri(art)}"${use}/></svg>`;
}
