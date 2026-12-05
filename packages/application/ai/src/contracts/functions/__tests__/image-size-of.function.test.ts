/**
 * Stackra file contract:
 * Purpose: tests of the pixel checks (review M6 of STA-3331): `imageSizeOf` reads the width and height from a PNG
 *          `IHDR`, a GIF screen descriptor, a JPEG start-of-frame and the three WebP chunk forms without decoding
 *          anything, and nothing from bytes it cannot read; `checkImagePixels` refuses an image above the pixel cap (a
 *          decompression bomb) and one whose size cannot be read; `servedHeadersOf` serves only the four image types
 *          inline and everything else as a download with a safe type, always with `nosniff`.
 * Boundary: unit tier, pure; the headers are written out by hand.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (the plan's step 3.6); STA-3331.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkImagePixels } from "#contracts/functions/check-image-pixels.function";
import { imageSizeOf } from "#contracts/functions/image-size-of.function";
import { servedHeadersOf } from "#contracts/functions/served-headers-of.function";

/** A PNG head of the given size. */
const png = (width: number, height: number) => {
  const head = new Uint8Array(33);
  head.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(head.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return head;
};

/** A GIF head of the given size. */
const gif = (width: number, height: number) => {
  const head = new Uint8Array(13);
  head.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
  const view = new DataView(head.buffer);
  view.setUint16(6, width, true);
  view.setUint16(8, height, true);
  return head;
};

/** A JPEG with an APP0 segment, then a baseline start-of-frame of the given size. */
const jpeg = (width: number, height: number) => {
  const head = new Uint8Array(4 + 6 + 2 + 9);
  head.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08]);
  const view = new DataView(head.buffer);
  view.setUint16(13, height);
  view.setUint16(15, width);
  return head;
};

/** A WebP head of the extended (`VP8X`) form. */
const webp = (width: number, height: number) => {
  const head = new Uint8Array(30);
  head.set([
    ...new TextEncoder().encode("RIFF"),
    0,
    0,
    0,
    0,
    ...new TextEncoder().encode("WEBPVP8X"),
  ]);
  const minus = (value: number, at: number) => {
    head[at] = (value - 1) & 0xff;
    head[at + 1] = ((value - 1) >> 8) & 0xff;
    head[at + 2] = ((value - 1) >> 16) & 0xff;
  };
  minus(width, 24);
  minus(height, 27);
  return head;
};

describe("imageSizeOf", () => {
  it.each([
    ["png", png(4000, 3000)],
    ["gif", gif(4000, 3000)],
    ["jpeg", jpeg(4000, 3000)],
    ["webp", webp(4000, 3000)],
  ])("reads a %s size", (_name, head) => {
    expect(imageSizeOf(head)).toEqual({ width: 4000, height: 3000 });
  });

  it("reads nothing from bytes it does not know", () => {
    expect(imageSizeOf(new Uint8Array([0xff, 0xd8, 0xff]))).toBeUndefined();
    expect(imageSizeOf(new TextEncoder().encode("hello"))).toBeUndefined();
  });
});

describe("checkImagePixels", () => {
  it("refuses a decompression bomb and an unreadable image, and passes a photo", () => {
    expect(checkImagePixels(png(30_000, 30_000))).toEqual({ ok: false, reason: "image_too_large" });
    expect(checkImagePixels(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toEqual({
      ok: false,
      reason: "image_unreadable",
    });
    expect(checkImagePixels(jpeg(4000, 3000))).toEqual({ ok: true });
  });
});

describe("servedHeadersOf", () => {
  it("serves the four image types inline and everything else as a download, always nosniff", () => {
    expect(servedHeadersOf("image/png")).toEqual({
      contentType: "image/png",
      disposition: "inline",
      noSniff: true,
    });
    expect(servedHeadersOf("text/plain")).toEqual({
      contentType: "text/plain; charset=utf-8",
      disposition: "attachment",
      noSniff: true,
    });
    for (const active of ["text/html", "image/svg+xml", "application/xhtml+xml"])
      expect(servedHeadersOf(active)).toEqual({
        contentType: "application/octet-stream",
        disposition: "attachment",
        noSniff: true,
      });
  });
});

describe("imageSizeOf, GIF frames (re-review R-L6)", () => {
  it("counts a frame that declares more than the logical screen", () => {
    const head = new Uint8Array(13 + 10 + 1 + 2 + 1);
    head.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 10, 0, 10, 0, 0x00, 0, 0]);
    // an image descriptor at 13: left 0, top 0, 30,000 by 30,000, no local colour table
    head.set([0x2c, 0, 0, 0, 0, 0x30, 0x75, 0x30, 0x75, 0x00], 13);
    head.set([0x02, 0x01, 0x00, 0x00], 23);
    expect(imageSizeOf(head)).toEqual({ width: 30_000, height: 30_000 });
    expect(checkImagePixels(head)).toEqual({ ok: false, reason: "image_too_large" });
  });
});
