/**
 * Stackra file contract:
 * Purpose: proves `rememberedPageSizeOf` takes a stored size only when it is one the list offers (10, 20, 50 or 100 by
 *          default) and ignores anything else a storage may hold.
 * Boundary: pure function; no DOM.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08); ADR 0022 (test
 *          placement).
 */
import { rememberedPageSizeOf } from "#core/functions/remembered-page-size-of.function";

describe("rememberedPageSizeOf", () => {
  it("takes the sizes the list offers", () => {
    expect(["10", "20", "50", "100"].map((text) => rememberedPageSizeOf(text))).toEqual([
      10, 20, 50, 100,
    ]);
  });

  it("ignores nothing stored, other numbers, fractions and words", () => {
    for (const text of [null, undefined, "", "25", "1000", "20.0", " 20", "-10", "fifty", "1e2"])
      expect(rememberedPageSizeOf(text)).toBeUndefined();
  });

  it("checks against the sizes a list offers when it offers its own", () => {
    expect(rememberedPageSizeOf("25", [25, 75])).toBe(25);
    expect(rememberedPageSizeOf("20", [25, 75])).toBeUndefined();
  });
});
