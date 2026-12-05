/**
 * Stackra file contract:
 * Purpose: unit tests of `refusalCodeOf`: a code is trimmed and lower-cased; anything that is not snake_case, is
 *          longer than `REFUSAL_CODE_LIMIT` or is not a string is `undefined`.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 8.
 */
import { describe, expect, it } from "@stackra/testing";

import { REFUSAL_CODE_LIMIT } from "#node/constants/refusal-code-limit.constant";
import { refusalCodeOf } from "#node/functions/refusal-code-of.function";

describe(refusalCodeOf, () => {
  it("trims and lower-cases a code", () => {
    expect(refusalCodeOf(" Identity_Collision ")).toBe("identity_collision");
  });

  it("is undefined for anything that is not a snake_case code within the limit", () => {
    for (const input of ["", "../etc", "identity collision", "1_code", 7, undefined])
      expect(refusalCodeOf(input), String(input)).toBeUndefined();
    expect(refusalCodeOf("a".repeat(REFUSAL_CODE_LIMIT))).toBe("a".repeat(REFUSAL_CODE_LIMIT));
    expect(refusalCodeOf("a".repeat(REFUSAL_CODE_LIMIT + 1))).toBeUndefined();
  });
});
