/**
 * Stackra file contract:
 * Purpose: unit tests of `schemaKeyOf`: a `#/schemas/` reference is its key; anything else has none.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0237 (STA-2934 note).
 */
import { describe, expect, it } from "@stackra/testing";

import { schemaKeyOf } from "#core/functions/schema-key-of.function";

describe(schemaKeyOf, () => {
  it("reads a manifest schema reference and nothing else", () => {
    expect(schemaKeyOf({ $ref: "#/schemas/shop.Order" })).toBe("shop.Order");
    expect(schemaKeyOf({ $ref: "#/definitions/Order" })).toBeUndefined();
    expect(schemaKeyOf("shop.Order")).toBeUndefined();
    expect(schemaKeyOf(undefined)).toBeUndefined();
  });
});
