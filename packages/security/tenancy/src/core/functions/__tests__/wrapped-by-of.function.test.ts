/**
 * Stackra file contract:
 * Purpose: unit tests of `wrappedByOf`: the root label of an `sk1` form, and nothing for another driver's form, another
 *          format tag or a malformed form.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0188 (amendment of 2026-12-08).
 */
import { describe, expect, it } from "@stackra/testing";

import { wrappedByOf } from "#core/functions/wrapped-by-of.function";

describe(wrappedByOf, () => {
  it("reads the root label of an sk1 form only", () => {
    expect(wrappedByOf("sk1.r2.AAAA.BBBB")).toBe("r2");
    expect(wrappedByOf("sk1.r9999.A-_a.b_-B")).toBe("r9999");
    expect(wrappedByOf("sk2.r2.AAAA.BBBB")).toBeUndefined();
    expect(wrappedByOf("sk1.r0.AAAA.BBBB")).toBeUndefined();
    expect(wrappedByOf("sk1.r2.AAAA")).toBeUndefined();
    expect(wrappedByOf("AQICAHh0ZXN0")).toBeUndefined();
    expect(wrappedByOf("")).toBeUndefined();
  });
});
