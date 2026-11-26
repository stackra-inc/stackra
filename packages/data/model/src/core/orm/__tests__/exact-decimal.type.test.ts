/**
 * Stackra file contract:
 * Purpose: unit tests of `ExactDecimalType`: decimal text beyond a double's precision round-trips through the stored
 *          text unchanged, and a float, an exponent, `NaN` or `Infinity` is refused in both directions instead of
 *          rounded.
 * Boundary: test only; calls the conversions directly, without an ORM (the Postgres round trip is
 *           `@stackra/database`'s `exact-numbers.record.int.test.ts`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0133 (decision 2, as amended 2026-11-26); STA-1414.
 */
import type { Decimal } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { ExactDecimalType } from "#core/orm/exact-decimal.type";

describe(ExactDecimalType, () => {
  const type = new ExactDecimalType();

  it("round-trips decimal text beyond a double's precision", () => {
    const exact: Decimal = "12345678901234567890.123456789";
    expect(type.convertToDatabaseValue(exact)).toBe(exact);
    expect(type.convertToJSValue("12345678901234567890.123456789")).toBe(exact);
    expect(type.convertToJSValue("-0.0500")).toBe("-0.0500");
    expect(type.convertToDatabaseValue(null as unknown as Decimal)).toBeNull();
    expect(type.compareAsType()).toBe("string");
  });

  it("refuses a float, an exponent and NaN on write and on read", () => {
    expect(() => type.convertToDatabaseValue(0.1 as unknown as Decimal)).toThrow(RangeError);
    expect(() => type.convertToDatabaseValue("1e3")).toThrow(RangeError);
    expect(() => type.convertToDatabaseValue("NaN" as Decimal)).toThrow(/not plain decimal text/);
    expect(() => type.convertToJSValue("NaN")).toThrow(RangeError);
    expect(() => type.convertToJSValue("Infinity")).toThrow(RangeError);
  });
});
