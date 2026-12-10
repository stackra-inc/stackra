/**
 * Stackra file contract:
 * Purpose: unit tests of `@Unclassified`: it records the reason a personal- or secret-looking field needs no class,
 *          merges a subclass's fields over its parent's, refuses an empty or blank reason, and is refused on a class.
 * Boundary: test only; imports the subject through its `#core` alias and the runner through @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0147 (amendment 2026-12-09, STA-3957).
 */
import { describe, expect, it } from "@stackra/testing";

import { Schema } from "#core/bases/schema.base";
import { Unclassified } from "#core/decorators/unclassified.decorator";

class TokenRow extends Schema {
  @Unclassified("  the SHA-256 of the token; the token is never stored  ")
  tokenHash!: string;
}

class SignedTokenRow extends TokenRow {
  @Unclassified("a public verification code printed on the certificate")
  verifyToken!: string;
}

describe("Unclassified", () => {
  it("records the trimmed reason of each field", () => {
    expect(Unclassified.members(TokenRow).get("tokenHash")).toBe(
      "the SHA-256 of the token; the token is never stored",
    );
  });

  it("reads a subclass's fields with its parent's", () => {
    expect([...Unclassified.members(SignedTokenRow).keys()]).toEqual(["tokenHash", "verifyToken"]);
  });

  it("refuses an opt-out that does not say why", () => {
    expect(() => Unclassified("")).toThrow(TypeError);
    expect(() => Unclassified("   ")).toThrow(/needs a reason/);
  });

  it("is a field decorator of the shape kinds", () => {
    expect([Unclassified.kind, Unclassified.target]).toEqual(["unclassified", "field"]);
    expect(() => {
      @Unclassified("a class is not a field")
      class Whole extends Schema {}
      return Whole;
    }).toThrow(/@unclassified decorates a field, not a class/);
  });
});
