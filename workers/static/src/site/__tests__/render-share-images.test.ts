/**
 * Stackra file contract:
 * Purpose: unit tests of `renderShareImages` (STA-3788) with the real renderers and the theme's fonts: the Figentra
 *          share card is a 1200×630 PNG of a sane size at the path the registry names, `favicon.ico` holds the 16, 32
 *          and 48 images, the PNG icons are 32 and 180 square, and the favicon SVG is the brand's.
 * Boundary: renders in memory; no network, no file written.
 * Runtime: node
 * Governing contract: ADR 0284 (hosted static files); ADR 0022 (test placement); STA-3788.
 */
import { FIGENTRA_FAVICON_SVG, SHARE_CARD_PATH } from "#src/constants";
import { renderShareImages } from "#src/site/render-share-images";

/** The width and height a PNG's IHDR chunk records. */
function sizeOf(png: Uint8Array): [number, number] {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return [view.getUint32(16), view.getUint32(20)];
}

describe("renderShareImages", () => {
  it("draws the share card and the icons", async () => {
    const files = new Map((await renderShareImages()).map((file) => [file.path, file.body]));
    expect([...files.keys()]).toEqual([
      SHARE_CARD_PATH,
      "/favicon.ico",
      "/favicon.svg",
      "/icon-32.png",
      "/apple-touch-icon.png",
    ]);
    const card = files.get(SHARE_CARD_PATH) as Uint8Array;
    expect(SHARE_CARD_PATH).toBe("/og/figentra.png");
    expect(sizeOf(card)).toEqual([1200, 630]);
    expect(card.length).toBeGreaterThan(5000);
    expect(card.length).toBeLessThan(1_000_000);
    expect(sizeOf(files.get("/icon-32.png") as Uint8Array)).toEqual([32, 32]);
    expect(sizeOf(files.get("/apple-touch-icon.png") as Uint8Array)).toEqual([180, 180]);
    const ico = files.get("/favicon.ico") as Uint8Array;
    const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
    expect([view.getUint16(2, true), view.getUint16(4, true)]).toEqual([1, 3]);
    expect([ico[6], ico[22], ico[38]]).toEqual([16, 32, 48]);
    expect(files.get("/favicon.svg")).toBe(`${FIGENTRA_FAVICON_SVG}\n`);
  });
});
