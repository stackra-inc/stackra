/**
 * Stackra file contract:
 * Purpose: proves `successCloseSecondsOf` defaults to 10 seconds, rounds to whole seconds (never below one), and
 *          answers 0 (stay open) for 0, a negative number and anything that is not a finite number.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3747.
 */
import { successCloseSecondsOf } from "#core/functions/success-close-seconds-of.function";

describe("successCloseSecondsOf", () => {
  it("defaults to 10 seconds", () => {
    expect(successCloseSecondsOf(undefined)).toBe(10);
  });

  it("rounds a length to whole seconds, never below one", () => {
    expect(successCloseSecondsOf(4.6)).toBe(5);
    expect(successCloseSecondsOf(20)).toBe(20);
    expect(successCloseSecondsOf(0.2)).toBe(1);
  });

  it("keeps the step open for 0, a negative length or no number", () => {
    expect(successCloseSecondsOf(0)).toBe(0);
    expect(successCloseSecondsOf(-5)).toBe(0);
    expect(successCloseSecondsOf(Number.NaN)).toBe(0);
    expect(successCloseSecondsOf(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
