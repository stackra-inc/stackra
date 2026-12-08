/**
 * Stackra file contract:
 * Purpose: proves `mixColours` evaluates `color-mix(in oklab, …)` as CSS Color 5 does: a colour mixed with
 *          `transparent` keeps its channels and halves its alpha, shares that sum under 100 leave the shortfall as
 *          alpha, a share of 100 is the colour itself, and shares that sum to zero make the mix invalid.
 * Boundary: pure arithmetic in memory.
 * Runtime: node
 * Governing contract: CSS Color 5 (`color-mix`); ADR 0022 (test placement); STA-3748.
 */
import type { PaintedColour } from "#contracts/types/painted-colour.type";
import { mixColours } from "#core/functions/mix-colours.function";

const WHITE: PaintedColour = { rgb: [255, 255, 255], alpha: 1 };
const CLEAR: PaintedColour = { rgb: [0, 0, 0], alpha: 0 };
const BLUE: PaintedColour = { rgb: [0, 0, 255], alpha: 1 };

/** Channels within a rounding step of `expected`. */
const near = (colour: PaintedColour | undefined, rgb: readonly number[], alpha: number) => {
  rgb.forEach((channel, index) => expect(colour?.rgb[index]).toBeCloseTo(channel, 0));
  expect(colour?.alpha).toBeCloseTo(alpha, 5);
};

describe("mixColours", () => {
  it("keeps a colour's channels when mixed with transparent, halving its alpha", () => {
    near(mixColours(WHITE, 50, CLEAR, 50), [255, 255, 255], 0.5);
  });

  it("keeps the shortfall as alpha when the shares sum under 100", () => {
    near(mixColours(WHITE, 30, WHITE, 30), [255, 255, 255], 0.6);
  });

  it("is the first colour at 100% and invalid when the shares sum to zero", () => {
    near(mixColours(BLUE, 100, WHITE, 0), [0, 0, 255], 1);
    expect(mixColours(BLUE, 0, WHITE, 0)).toBeUndefined();
  });
});
