/**
 * Stackra file contract:
 * Purpose: `imageSizeOf(bytes)`, an image's width and height read from its header without decoding it: the PNG
 *          `IHDR`, the GIF logical screen grown by any frame descriptor that declares more, the first JPEG
 *          start-of-frame, or the WebP `VP8`, `VP8L` or `VP8X` chunk.
 * Boundary: pure; it reads at most the bytes given, never inflates or decodes, and answers `undefined` for bytes it
 *           cannot read (a JPEG whose frame header lies past the bytes given, any other format).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6); STA-3331 (review M6).
 */

/** The JPEG start-of-frame markers (SOF0 to SOF15, without DHT, JPG and DAC). */
const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

/** ASCII at a byte offset. */
const ascii = (bytes: Uint8Array, at: number, length: number): string =>
  String.fromCodePoint(...bytes.subarray(at, at + length));

/** The JPEG frame size, scanning the markers from the start. */
function jpegSize(
  bytes: Uint8Array,
  view: DataView,
): { width: number; height: number } | undefined {
  let at = 2;
  while (at + 9 <= bytes.length) {
    if (bytes[at] !== 0xff) return undefined;
    const marker = bytes[at + 1] ?? 0;
    if (SOF.has(marker)) return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
    at += 2 + view.getUint16(at + 2);
  }
  return undefined;
}

/** The colour table's byte length from a GIF flags byte, or 0 when it has none. */
const gifTable = (flags: number): number =>
  (flags & 0x80) === 0 ? 0 : 3 * (1 << ((flags & 0x07) + 1));

/** The index past a GIF run of data sub-blocks starting at `at`. */
function pastSubBlocks(bytes: Uint8Array, at: number): number {
  let next = at;
  while (next < bytes.length && bytes[next] !== 0) next += (bytes[next] ?? 0) + 1;
  return next + 1;
}

/** The GIF size: the logical screen, grown by any frame that declares more (some decoders allocate per frame). */
function gifSize(bytes: Uint8Array, view: DataView): { width: number; height: number } {
  let width = view.getUint16(6, true);
  let height = view.getUint16(8, true);
  let at = 13 + gifTable(bytes[10] ?? 0);
  while (at < bytes.length) {
    const block = bytes[at];
    if (block === 0x2c && at + 10 <= bytes.length) {
      width = Math.max(width, view.getUint16(at + 1, true) + view.getUint16(at + 5, true));
      height = Math.max(height, view.getUint16(at + 3, true) + view.getUint16(at + 7, true));
      at = pastSubBlocks(bytes, at + 10 + gifTable(bytes[at + 9] ?? 0) + 1);
    } else if (block === 0x21) at = pastSubBlocks(bytes, at + 2);
    else break;
  }
  return { width, height };
}

/** The WebP canvas size from its first chunk. */
function webpSize(
  bytes: Uint8Array,
  view: DataView,
): { width: number; height: number } | undefined {
  const chunk = ascii(bytes, 12, 4);
  if (chunk === "VP8X" && bytes.length >= 30)
    return {
      width: 1 + ((bytes[24] ?? 0) | ((bytes[25] ?? 0) << 8) | ((bytes[26] ?? 0) << 16)),
      height: 1 + ((bytes[27] ?? 0) | ((bytes[28] ?? 0) << 8) | ((bytes[29] ?? 0) << 16)),
    };
  if (chunk === "VP8 " && bytes.length >= 30)
    return {
      width: view.getUint16(26, true) & 0x3f_ff,
      height: view.getUint16(28, true) & 0x3f_ff,
    };
  if (chunk === "VP8L" && bytes.length >= 25) {
    const bits = view.getUint32(21, true);
    return { width: (bits & 0x3f_ff) + 1, height: ((bits >> 14) & 0x3f_ff) + 1 };
  }
  return undefined;
}

/**
 * The image's size in pixels.
 *
 * @param bytes - the file's bytes, or enough of its start to hold the header.
 * @returns the width and height, or `undefined` when the header cannot be read.
 * @example
 * imageSizeOf(pngBytes); // { width: 4000, height: 3000 }
 */
export function imageSizeOf(bytes: Uint8Array): { width: number; height: number } | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && bytes[0] === 0x89 && ascii(bytes, 12, 4) === "IHDR")
    return { width: view.getUint32(16), height: view.getUint32(20) };
  if (bytes.length >= 10 && ascii(bytes, 0, 4) === "GIF8") return gifSize(bytes, view);
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) return jpegSize(bytes, view);
  if (bytes.length >= 16 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP")
    return webpSize(bytes, view);
  return undefined;
}
