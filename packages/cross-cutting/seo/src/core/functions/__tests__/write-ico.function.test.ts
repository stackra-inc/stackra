/**
 * Stackra file contract:
 * Purpose: unit tests of `writeIco`: the ICO header, one directory entry per image (size, 32 bits, byte length,
 *          offset; 256 written as 0), the PNG bytes after the directory, and the refusal of no image, a size outside
 *          1 to 256 or bytes that are not a PNG.
 * Boundary: test only; the "PNGs" are the signature plus a marker byte, enough for the container.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301; STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { writeIco } from "#core/functions/write-ico.function";

/** A stand-in PNG: the signature and one marker byte. */
const png = (marker: number): Uint8Array =>
  new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, marker]);

describe("writeIco", () => {
  it("writes the header, the directory and the images", () => {
    const bytes = writeIco([
      { size: 16, png: png(1) },
      { size: 256, png: png(2) },
    ]);
    const view = new DataView(bytes.buffer);
    expect([view.getUint16(0, true), view.getUint16(2, true), view.getUint16(4, true)]).toEqual([
      0, 1, 2,
    ]);
    // The first entry: 16 x 16, 1 plane, 32 bits, 9 bytes at offset 6 + 2 * 16.
    expect([bytes[6], bytes[7], view.getUint16(10, true), view.getUint16(12, true)]).toEqual([
      16, 16, 1, 32,
    ]);
    expect([view.getUint32(14, true), view.getUint32(18, true)]).toEqual([9, 38]);
    // The second: 256 is written as 0, its bytes follow the first image's.
    expect([bytes[22], bytes[23], view.getUint32(34, true)]).toEqual([0, 0, 47]);
    expect(bytes.length).toBe(38 + 9 + 9);
    expect(bytes[46]).toBe(1);
    expect(bytes[55]).toBe(2);
  });

  it("refuses no image, a size outside 1 to 256 and bytes that are not a PNG", () => {
    expect(() => writeIco([])).toThrow(RangeError);
    expect(() => writeIco([{ size: 512, png: png(1) }])).toThrow(RangeError);
    expect(() => writeIco([{ size: 32, png: new Uint8Array([1, 2, 3]) }])).toThrow(TypeError);
  });
});
