/**
 * Stackra file contract:
 * Purpose: proves `successOutcomeOf` reads done when nothing failed, partial when some records failed and some went
 *          through, failed when nothing went through, and counts a listed failure even without `counts.failed`.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3747.
 */
import { successOutcomeOf } from "#core/functions/success-outcome-of.function";

describe("successOutcomeOf", () => {
  it("is done when nothing failed", () => {
    expect(successOutcomeOf({ created: 12 })).toBe("done");
    expect(successOutcomeOf({ created: 0, failed: 0 })).toBe("done");
    expect(successOutcomeOf(undefined)).toBe("done");
  });

  it("is partial when some failed and some went through", () => {
    expect(successOutcomeOf({ created: 10, failed: 2 })).toBe("partial");
    expect(successOutcomeOf({ updated: 3, failed: 1 })).toBe("partial");
  });

  it("is failed when nothing went through", () => {
    expect(successOutcomeOf({ failed: 3 })).toBe("failed");
    expect(successOutcomeOf({ skipped: 4, failed: 1 })).toBe("failed");
  });

  it("counts listed failures even when the counts leave them out", () => {
    const failures = [{ id: "row-14", label: "Row 14", reason: "The email is already in use" }];
    expect(successOutcomeOf({ created: 5 }, failures)).toBe("partial");
    expect(successOutcomeOf(undefined, failures)).toBe("failed");
  });
});
