/**
 * Stackra file contract:
 * Purpose: `fitWithin(width, height, longEdge)`, an image's size scaled so its long edge is at most `longEdge` (1,568
 *          or 2,576 pixels in the configuration), keeping the ratio and never scaling up.
 * Boundary: pure maths; the client resizes with it before an upload, so a model never receives more pixels than the
 *           product chose. Sides are rounded to whole pixels and never fall below 1.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: client resize to 1,568 or 2,576 pixels); STA-3331.
 */

/**
 * The size to resize to.
 *
 * @param width - the image's width in pixels.
 * @param height - the image's height in pixels.
 * @param longEdge - the longest side allowed.
 * @returns the new size and whether it changed.
 * @example
 * fitWithin(4000, 3000, 1568); // { width: 1568, height: 1176, scaled: true }
 */
export function fitWithin(
  width: number,
  height: number,
  longEdge: number,
): { readonly width: number; readonly height: number; readonly scaled: boolean } {
  const long = Math.max(width, height);
  if (long <= longEdge) return { width, height, scaled: false };
  const ratio = longEdge / long;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
    scaled: true,
  };
}
