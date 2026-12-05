/**
 * Stackra file contract:
 * Purpose: unit tests of `encodeIcns`, `pngSize` and the WCAG check brand.yaml uses (`contrastRatio` of
 *          @stackra/tokens): the `.icns` header and each element's OSType, big-endian length (header included) and
 *          bytes; a bad OSType refused; a PNG's IHDR size read and a non-PNG refused; WCAG contrast at its ends and
 *          for the Stackra tile colours.
 * Boundary: test only; no renderer.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decisions D9 and D10).
 */
import { describe, expect, it } from "@stackra/testing";

import { contrastRatio } from "@stackra/tokens";
import { encodeIcns } from "#core/functions/encode-icns.function";
import { pngSize } from "#core/functions/png-size.function";

/** A fake PNG: the signature, an IHDR length and type, then width and height. */
function fakePng(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}

describe("encodeIcns", () => {
  it("frames each PNG under its OSType with big-endian lengths", () => {
    const icns = encodeIcns([
      { type: "ic07", png: new Uint8Array([1, 2]) },
      { type: "ic10", png: new Uint8Array([3]) },
    ]);
    const view = new DataView(icns.buffer);
    const text = (at: number) => new TextDecoder().decode(icns.slice(at, at + 4));
    expect(text(0)).toBe("icns");
    expect(view.getUint32(4)).toBe(icns.byteLength);
    expect(icns.byteLength).toBe(8 + 10 + 9);
    expect([text(8), view.getUint32(12), icns.subarray(16, 18)]).toEqual([
      "ic07",
      10,
      new Uint8Array([1, 2]),
    ]);
    expect([text(18), view.getUint32(22), icns.subarray(26)]).toEqual([
      "ic10",
      9,
      new Uint8Array([3]),
    ]);
  });

  it("refuses an OSType that is not four characters", () => {
    expect(() => encodeIcns([{ type: "ic1", png: new Uint8Array() }])).toThrow(RangeError);
  });
});

describe("pngSize and contrastRatio", () => {
  it("reads the IHDR size, and nothing from a non-PNG", () => {
    expect(pngSize(fakePng(1200, 630))).toEqual({ width: 1200, height: 630 });
    expect(pngSize(new TextEncoder().encode("<svg/>".padEnd(30)))).toBeUndefined();
  });

  it("measures WCAG contrast", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21);
    expect(contrastRatio("#1C1E21", "#1C1E21")).toBe(1);
    expect(contrastRatio("#1C1E21", "#E2E9F0")).toBeGreaterThan(3);
  });
});
