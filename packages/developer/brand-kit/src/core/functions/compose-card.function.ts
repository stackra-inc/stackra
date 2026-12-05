/**
 * Stackra file contract:
 * Purpose: `composeCard(options)`, a rectangular wrapper SVG (social image, README banner): a background colour with
 *          one source centred inside a box that is a share of the card's width and height, kept to its aspect ratio
 *          (`fit: "meet"`), or one finished image covering the whole card (`fit: "cover"`, a social override).
 * Boundary: pure; writes SVG text, rasterises nothing.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D2, D3 and D9).
 */
import { svgDataUri } from "#core/functions/svg-data-uri.function";

/** What to compose. */
interface CardOptions {
  /** Card width in pixels. */
  readonly width: number;
  /** Card height in pixels. */
  readonly height: number;
  /** The background colour. */
  readonly background: string;
  /** The source SVG text. */
  readonly art: string;
  /** `meet`: centred in the box; `cover`: fills the card, cropped to its ratio. */
  readonly fit: "meet" | "cover";
  /** The box as a share of width and height (meet only). Default: 0.5 by 0.4. */
  readonly box?: { readonly width: number; readonly height: number };
}

/**
 * The composed SVG, `width` by `height`.
 *
 * @example
 * composeCard({ width: 1200, height: 630, background: "#F5F6F3", art: logo, fit: "meet" });
 */
export function composeCard(options: CardOptions): string {
  const { width, height, background, art, fit } = options;
  const box =
    fit === "cover" ? { width: 1, height: 1 } : (options.box ?? { width: 0.5, height: 0.4 });
  const w = Math.round(width * box.width);
  const h = Math.round(height * box.height);
  const x = Math.round((width - w) / 2);
  const y = Math.round((height - h) / 2);
  const ratio = fit === "cover" ? "xMidYMid slice" : "xMidYMid meet";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${background}"/><image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${ratio}" href="${svgDataUri(art)}"/></svg>`;
}
