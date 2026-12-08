/**
 * Stackra file contract:
 * Purpose: proves `successCountdownTick` takes a second off while the step is visible, holds while it is hidden, and
 *          never goes below zero.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3747.
 */
import { successCountdownTick } from "#core/functions/success-countdown-tick.function";

describe("successCountdownTick", () => {
  it("counts down while visible and holds while hidden", () => {
    expect(successCountdownTick(3, true)).toBe(2);
    expect(successCountdownTick(3, false)).toBe(3);
  });

  it("never goes below zero", () => {
    expect(successCountdownTick(0, true)).toBe(0);
  });
});
