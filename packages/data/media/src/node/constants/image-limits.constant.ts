/**
 * Stackra file contract:
 * Purpose: `IMAGE_LIMITS`, the pixel ceilings `SharpImageTransformerDriver` holds every image to: the pixels of an
 *          input image or layer, and the longest side of the output, so a small file that declares a huge canvas (a
 *          decompression bomb) is refused before sharp decodes it (STA-3979, F8 of the 2026-12-09 security audit).
 * Boundary: numbers only. `maxInputPixels` is 50 megapixels (a 48 MP phone photo passes; sharp's own default is 268
 *           MP, a gigabyte of RGBA), `maxOutputSide` is 16,384 pixels, libvips' largest output edge in practice. The
 *           driver reads each image's declared size from its header first and passes the same ceiling to sharp, so the
 *           check holds twice.
 * Runtime: node
 * Governing contract: ADR 0222 (decision 3); ADR 0294 (decision 16); STA-3979.
 */

/** The ceilings of one image transform. */
export const IMAGE_LIMITS = Object.freeze({
  /** The most pixels (width x height) an input image or a layer may declare. */
  maxInputPixels: 50_000_000,
  /** The most pixels the requested `width` or `height` of the output may be. */
  maxOutputSide: 16_384,
});
