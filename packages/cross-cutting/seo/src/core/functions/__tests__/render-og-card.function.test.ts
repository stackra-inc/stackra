/**
 * Stackra file contract:
 * Purpose: unit tests of `renderOgCard`: the card's tree, size and fonts reach the layout engine, its SVG reaches the
 *          rasteriser at the card's width, the bytes come back as a fresh `Uint8Array`, and a size outside 200 to
 *          4096 whole pixels is refused before any fetch; supplied faces are used as they are, a byte view copied out
 *          to its own ArrayBuffer, and the defaults are never loaded (STA-3788); the font timeout it is given reaches
 *          the loader.
 * Boundary: test only; the font loader is mocked and both engines are fakes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decision 7).
 */
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import type { OgCard } from "#contracts/types/og-card.type";
import { loadOgFonts } from "#core/functions/load-og-fonts.function";
import { renderOgCard } from "#core/functions/render-og-card.function";

vi.mock("#core/functions/load-og-fonts.function", () => ({
  loadOgFonts: vi.fn(async () => [
    { name: "Inter", data: new ArrayBuffer(1), weight: 700, style: "normal" },
  ]),
}));

/** A product card. */
const CARD: OgCard = {
  template: "product",
  width: 1200,
  height: 630,
  title: "Blue mug",
  siteName: "Acme",
  dir: "ltr",
  brand: {},
  logo: "",
};

describe("renderOgCard", () => {
  it("lays the card out and rasterises it at its width", async () => {
    const layout = vi.fn(async () => "<svg/>");
    const rasterize = vi.fn(() => new Uint8Array([137, 80, 78, 71]));
    const png = await renderOgCard(CARD, layout, rasterize);
    expect(layout).toHaveBeenCalledWith(expect.objectContaining({ type: "div" }), {
      width: 1200,
      height: 630,
      fonts: [{ name: "Inter", data: expect.any(ArrayBuffer), weight: 700, style: "normal" }],
    });
    expect(rasterize).toHaveBeenCalledWith("<svg/>", 1200);
    expect(png).toEqual(new Uint8Array([137, 80, 78, 71]));
    expect(png.buffer).toBeInstanceOf(ArrayBuffer);
  });

  it("hands the font timeout it is given to the loader", async () => {
    vi.mocked(loadOgFonts).mockClear();
    await renderOgCard(
      CARD,
      vi.fn(async () => "<svg/>"),
      () => new Uint8Array([137]),
      undefined,
      Duration.seconds(2),
    );
    expect(loadOgFonts).toHaveBeenCalledWith(Duration.seconds(2));
  });

  it("refuses a size outside 200 to 4096 whole pixels before fetching fonts", async () => {
    vi.mocked(loadOgFonts).mockClear();
    for (const size of [{ width: 199 }, { height: 4097 }, { width: 1200.5 }]) {
      await expect(renderOgCard({ ...CARD, ...size }, vi.fn(), vi.fn())).rejects.toThrow(
        RangeError,
      );
    }
    expect(loadOgFonts).not.toHaveBeenCalled();
  });

  it("throws what an engine throws", async () => {
    const layout = vi.fn(async () => {
      throw new Error("layout failed");
    });
    await expect(renderOgCard(CARD, layout, vi.fn())).rejects.toThrow("layout failed");
  });

  it("sets the card in supplied faces without loading the defaults", async () => {
    vi.mocked(loadOgFonts).mockClear();
    const layout = vi.fn(async () => "<svg/>");
    const bytes = new Uint8Array([1, 2, 3]);
    await renderOgCard(CARD, layout, () => new Uint8Array([137]), [
      { name: "Geist", data: bytes.subarray(1), weight: 400, style: "normal" },
    ]);
    expect(loadOgFonts).not.toHaveBeenCalled();
    const [, options] = layout.mock.calls[0] as unknown as [
      unknown,
      { fonts: { data: ArrayBuffer }[] },
    ];
    expect(options.fonts[0]?.data).toBeInstanceOf(ArrayBuffer);
    expect([...new Uint8Array(options.fonts[0]?.data ?? new ArrayBuffer(0))]).toEqual([2, 3]);
  });
});
