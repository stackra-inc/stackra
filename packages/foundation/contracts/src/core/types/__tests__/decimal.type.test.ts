/**
 * Stackra file contract:
 * Purpose: type tests of `Decimal`: decimal text is accepted, while a `number`, a word and `Infinity` are refused at
 *          compile time, so an exact value is never passed as a float.
 * Boundary: test only; the assertions are compile-time (`@ts-expect-error`) plus runtime checks of the same values.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0133 (decision 2, as
 *                     amended 2026-11-26); STA-1414.
 */
import { describe, expect, it } from "@stackra/testing";

import type { Decimal } from "#core/types/decimal.type";

describe("Decimal", () => {
  it("takes decimal text", () => {
    const rate: Decimal = "0.0500";
    const amounts: Decimal[] = ["-12.50", "12345678901234567890.123456789", "7"];
    expect([rate, ...amounts]).toEqual(["0.0500", "-12.50", "12345678901234567890.123456789", "7"]);
  });

  it("refuses a number, a word and Infinity", () => {
    // @ts-expect-error -- a number is a binary float, never an exact decimal
    const float: Decimal = 0.1;
    // @ts-expect-error -- not a number
    const word: Decimal = "ten";
    // @ts-expect-error -- not finite
    const infinite: Decimal = "Infinity";
    expect([float, word, infinite]).toHaveLength(3);
  });
});
