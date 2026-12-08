/**
 * Stackra file contract:
 * Purpose: unit tests of `quoteLiteral` (ADR 0544): quotes doubled, a backslash value in the `E'…'` form with its
 *          backslashes doubled (as Postgres' quote_literal), and a NUL byte refused.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 7 and 8; proposed, STA-3616).
 */
import { describe, expect, it } from "@stackra/testing";

import { quoteLiteral } from "#core/functions/quote-literal.function";

describe("quoteLiteral", () => {
  it("single-quotes a plain value", () => {
    expect(quoteLiteral("managed-by: runway main-db")).toBe("'managed-by: runway main-db'");
  });

  it("doubles a single quote", () => {
    expect(quoteLiteral("it's")).toBe("'it''s'");
  });

  it("uses the escape-string form and doubles backslashes when the value holds one", () => {
    // `a\'b` would end a plain literal early with standard_conforming_strings off.
    expect(quoteLiteral("a\\'b")).toBe("E'a\\\\''b'");
  });

  it("refuses a NUL byte", () => {
    expect(() => quoteLiteral("a\u0000b")).toThrow();
  });
});
