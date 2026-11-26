/**
 * Stackra file contract:
 * Purpose: unit and type tests of `bigInt()`: digit text past 2^53, a safe-integer number and a `bigint` decode to the
 *          exact `bigint`; `z.encode` writes the digit text back; an unsafe number, a fraction, an exponent and a
 *          value outside the signed 64-bit range fail; the output is `bigint`.
 * Boundary: test only; imports the subject through its `#core` alias and the runner through @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0133 (decision 2, as
 *                     amended 2026-11-26); STA-1414.
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { z } from "zod";

import { bigInt } from "#core/functions/big-int.function";

describe("bigInt()", () => {
  it("decodes digit text, a safe integer and a bigint exactly", () => {
    expect(bigInt().parse("9007199254740993")).toBe(9_007_199_254_740_993n);
    expect(bigInt().parse("-9223372036854775808")).toBe(-(2n ** 63n));
    expect(bigInt().parse("9223372036854775807")).toBe(2n ** 63n - 1n);
    expect(bigInt().parse(42)).toBe(42n);
    expect(bigInt().parse(7n)).toBe(7n);
  });

  it("encodes back to the digit text", () => {
    expect(z.encode(bigInt(), 9_007_199_254_740_993n)).toBe("9007199254740993");
    expect(z.encode(z.object({ total: bigInt() }), { total: -5n })).toEqual({ total: "-5" });
  });

  it.each([
    2 ** 53,
    1.5,
    "1.5",
    "1e3",
    "+1",
    " 1",
    "",
    "9223372036854775808",
    "-9223372036854775809",
    2n ** 63n,
  ])("refuses %s", (value) => {
    expect(bigInt().safeParse(value).success).toBe(false);
  });

  it("outputs bigint", () => {
    expectTypeOf<z.output<ReturnType<typeof bigInt>>>().toEqualTypeOf<bigint>();
  });
});
