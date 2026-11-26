/**
 * Stackra file contract:
 * Purpose: unit tests of `BigIntegerType`: a `bigint` past 2^53 and both ends of the signed 64-bit range round-trip
 *          through the stored text unchanged, a safe integer or digit text a query passes is taken, and a value outside
 *          the range, an unsafe or fractional number or an exponent is refused instead of rounded.
 * Boundary: test only; calls the conversions directly, without an ORM (the Postgres round trip is
 *           `@stackra/database`'s `exact-numbers.record.int.test.ts`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0133 (decision 2, as amended 2026-11-26); STA-1414.
 */
import { describe, expect, it } from "@stackra/testing";

import { BigIntegerType } from "#core/orm/big-integer.type";

describe(BigIntegerType, () => {
  const type = new BigIntegerType();

  it("round-trips a bigint past 2^53 and both ends of the column's range", () => {
    expect(type.convertToDatabaseValue(9_007_199_254_740_993n)).toBe("9007199254740993");
    expect(type.convertToJSValue("9007199254740993")).toBe(9_007_199_254_740_993n);
    expect(type.convertToDatabaseValue(2n ** 63n - 1n)).toBe("9223372036854775807");
    expect(type.convertToDatabaseValue(-(2n ** 63n))).toBe("-9223372036854775808");
    expect(type.convertToJSValue(-(2n ** 63n))).toBe(-(2n ** 63n));
    expect(type.convertToDatabaseValue(null)).toBeNull();
    expect(type.compareAsType()).toBe("bigint");
  });

  it("takes a safe integer or digit text a query passes", () => {
    expect(type.convertToDatabaseValue(42 as unknown as bigint)).toBe("42");
    expect(type.convertToDatabaseValue("-7" as unknown as bigint)).toBe("-7");
  });

  it("refuses a value it cannot store exactly", () => {
    expect(() => type.convertToDatabaseValue(2n ** 63n)).toThrow(/signed 64-bit range/);
    expect(() => type.convertToDatabaseValue(-(2n ** 63n) - 1n)).toThrow(RangeError);
    expect(() => type.convertToDatabaseValue((2 ** 53) as unknown as bigint)).toThrow(RangeError);
    expect(() => type.convertToDatabaseValue(1.5 as unknown as bigint)).toThrow(RangeError);
    expect(() => type.convertToDatabaseValue("1e3" as unknown as bigint)).toThrow(RangeError);
  });
});
