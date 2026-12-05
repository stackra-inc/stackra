/**
 * Stackra file contract:
 * Purpose: `encodeIcns(elements)`, packs PNG images into one macOS `.icns` file, so the desktop icon needs no image
 *          library or `iconutil`: the header `icns` and the file length, then per element its four-character OSType,
 *          its length (header included) and the PNG bytes, all lengths big-endian.
 * Boundary: pure; never decodes the PNGs. The OSTypes and sizes are `BRAND_SIZES.desktop.icnsElements` (the PNG
 *           types macOS 10.8 and later shows inside an .app: ic07 to ic14).
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D10).
 */

/** One element: its OSType and its PNG bytes. */
interface IcnsElement {
  /** Four ASCII characters (`ic10`). */
  readonly type: string;
  /** The PNG. */
  readonly png: Uint8Array;
}

/** The file header and each element header: four type bytes and a 32-bit length. */
const HEADER = 8;

/**
 * The `.icns` bytes holding `elements`, in the order given.
 *
 * @example
 * const icns = encodeIcns([{ type: "ic10", png: png1024 }]);
 * @throws RangeError when a type is not four ASCII characters.
 */
export function encodeIcns(elements: readonly IcnsElement[]): Uint8Array {
  const total = elements.reduce((sum, element) => sum + HEADER + element.png.byteLength, HEADER);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  const tag = (at: number, text: string) => {
    if (!/^[\x20-\x7e]{4}$/.test(text))
      throw new RangeError(`An icns type is four ASCII characters, got ${JSON.stringify(text)}`);
    for (let index = 0; index < 4; index += 1) out[at + index] = text.codePointAt(index) ?? 0;
  };
  tag(0, "icns");
  view.setUint32(4, total);
  let offset = HEADER;
  for (const element of elements) {
    tag(offset, element.type);
    view.setUint32(offset + 4, HEADER + element.png.byteLength);
    out.set(element.png, offset + HEADER);
    offset += HEADER + element.png.byteLength;
  }
  return out;
}
