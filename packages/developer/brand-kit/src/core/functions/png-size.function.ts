/**
 * Stackra file contract:
 * Purpose: `pngSize(bytes)`, the pixel width and height a PNG declares in its IHDR chunk, so a PNG source can be
 *          checked against the largest slot it feeds and the size tests can read a made file without an image
 *          library.
 * Boundary: pure; it reads 24 bytes and decodes nothing. Not a PNG: `undefined`.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D9: no native image library).
 */

/** The eight-byte PNG signature. */
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * The size of a PNG, or `undefined` when `bytes` is not one.
 *
 * @example
 * pngSize(readFileSync("icon.png")); // { width: 1024, height: 1024 }
 */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | undefined {
  if (bytes.byteLength < 24 || SIGNATURE.some((byte, at) => bytes[at] !== byte)) return undefined;
  // The first chunk is IHDR: length (4), type (4), then width and height as big-endian 32-bit integers.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}
