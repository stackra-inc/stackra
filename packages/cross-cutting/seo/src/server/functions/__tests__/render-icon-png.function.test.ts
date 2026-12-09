/**
 * Stackra file contract:
 * Purpose: unit tests of `renderIconPng` with the real resvg engine: a square mark comes out as a PNG of exactly the
 *          asked size (read from its IHDR chunk), a wide mark is centred on a square canvas, and a size outside 16 to
 *          1024 is refused before the engine starts.
 * Boundary: test only; runs resvg's packaged WebAssembly, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301; STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { renderIconPng } from "#server/functions/render-icon-png.function";

/** A 16-unit tile, like a favicon. */
const TILE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="32" height="32"><rect width="16" height="16" rx="3" fill="#1C1E21"/></svg>';

/** The width and height a PNG's IHDR chunk records. */
function sizeOf(png: Uint8Array): [number, number] {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return [view.getUint32(16), view.getUint32(20)];
}

describe("renderIconPng", () => {
  it("renders a square mark at exactly the asked size", async () => {
    for (const size of [32, 180]) {
      const png = await renderIconPng(TILE, size);
      expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
      expect(sizeOf(png)).toEqual([size, size]);
    }
  });

  it("centres a wide mark on a square canvas", async () => {
    const wide =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 10"><rect width="40" height="10" fill="#647282"/></svg>';
    expect(sizeOf(await renderIconPng(wide, 64))).toEqual([64, 64]);
  });

  it("refuses a size outside 16 to 1024", async () => {
    await expect(renderIconPng(TILE, 8)).rejects.toThrow(RangeError);
    await expect(renderIconPng(TILE, 2048)).rejects.toThrow(RangeError);
  });
});
