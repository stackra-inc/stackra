/**
 * Stackra file contract:
 * Purpose: `writeIco`, the bytes of a `favicon.ico` holding PNG images (16, 32, 48 pixels...): the ICO header, one
 *          directory entry per image and the PNG bytes after them, as every browser since Internet Explorer 9 reads.
 * Boundary: a pure function over bytes. Each image is a PNG (its signature is checked) from 1 to 256 pixels square;
 *           anything else is refused rather than written as a broken icon. Images are written in the order given.
 * Runtime: isomorphic
 * Governing contract: ADR 0301; the ICO file format (PNG-compressed entries); STA-3788.
 */

/** The eight bytes every PNG file starts with. */
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10] as const;

/** The ICO header and one directory entry, in bytes. */
const HEADER = 6;
const ENTRY = 16;

/**
 * The ICO file of `images`.
 *
 * @example
 * writeIco([{ size: 16, png: await renderIconPng(svg, 16) }, { size: 32, png: await renderIconPng(svg, 32) }]);
 * @throws RangeError when there is no image or a size is not a whole number from 1 to 256.
 * @throws TypeError when an image is not a PNG.
 */
export function writeIco(
  images: readonly { readonly size: number; readonly png: Uint8Array }[],
): Uint8Array<ArrayBuffer> {
  if (images.length === 0) throw new RangeError("An icon file holds at least one image");
  for (const image of images) {
    if (!Number.isInteger(image.size) || image.size < 1 || image.size > 256)
      throw new RangeError("An icon image is whole pixels from 1 to 256");
    if (!PNG_SIGNATURE.every((byte, index) => image.png[index] === byte))
      throw new TypeError("An icon image is a PNG");
  }
  const total =
    HEADER + ENTRY * images.length + images.reduce((sum, image) => sum + image.png.length, 0);
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  // ICONDIR: reserved 0, type 1 (icon), image count.
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, images.length, true);
  let offset = HEADER + ENTRY * images.length;
  images.forEach((image, index) => {
    const entry = HEADER + ENTRY * index;
    // ICONDIRENTRY: width and height (0 means 256), no palette, reserved, 1 plane, 32 bits, size, offset.
    view.setUint8(entry, image.size === 256 ? 0 : image.size);
    view.setUint8(entry + 1, image.size === 256 ? 0 : image.size);
    view.setUint8(entry + 2, 0);
    view.setUint8(entry + 3, 0);
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, image.png.length, true);
    view.setUint32(entry + 12, offset, true);
    bytes.set(image.png, offset);
    offset += image.png.length;
  });
  return bytes;
}
