/**
 * Stackra file contract:
 * Purpose: tests of `refText`: numbers and strings draw as they are; an unresolved reference, or anything else, draws as
 *          an em dash and never shows the reference.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 21 and 22).
 */
import { describe, expect, it } from "@stackra/testing";

import { refText } from "#core/functions/ref-text.function";

describe("refText", () => {
  it("draws numbers and strings as they are", () => {
    expect(refText(42)).toBe("42");
    expect(refText("SAR 40.00")).toBe("SAR 40.00");
  });

  it("draws an unresolved reference as an em dash", () => {
    expect(refText({ ref: { call: "c1", path: "total" } })).toBe("—");
    expect(refText(undefined)).toBe("—");
  });
});
