/**
 * Stackra file contract:
 * Purpose: `COVER_TYPES`: the image files a package may declare as its cover or icon (package.json `stackra.cover` or
 *          `stackra.icon`, STA-3826), by extension, with the media type the cover route serves each with.
 * Boundary: a constant only. A path with any other extension is no cover: the card draws the generated one instead.
 *           SVG is allowed because the cover route serves it with a sandboxing CSP and `nosniff`, and the browser
 *           shows it through `<img>`, where an SVG never runs a script or loads anything.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3826.
 */

/** Allowed cover and icon extensions (lower case, without the dot), mapped to their media types. */
export const COVER_TYPES: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  svg: "image/svg+xml",
};
