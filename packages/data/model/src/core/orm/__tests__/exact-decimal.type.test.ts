/**
 * Stackra file contract:
 * Purpose: unit tests of `ExactDecimalType`: decimal text beyond a double's precision round-trips through the stored
 *          text unchanged, and a float, an exponent, `NaN` or `Infinity` is refused in both directions instead of
 *          rounded; change tracking compares the exact text, so a change past a double's precision is a change.
 * Boundary: test only; calls the conversions directly, without an ORM (the Postgres round trip is
 *           `@stackra/database`'s `exact-numbers.record.int.test.ts`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0133 (decision 2, as amended 2026-11-26); STA-1414.
 */
import { Platform } from "@mikro-orm/core";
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

  describe("compareValues", () => {
    // As the ORM sets it up: a platform, and gen's metadata, which names no precision or scale (the migration's).
    const tracked = new ExactDecimalType();
    tracked.platform = new (class extends Platform {})();

    it("reports a change past a double's precision", () => {
      expect(
        tracked.compareValues("12345678901234567890.123456789", "12345678901234567890.123456780"),
      ).toBe(false);
      expect(tracked.compareValues("0.10000000000000000001", "0.1")).toBe(false);
      expect(tracked.compareValues("9007199254740993", "9007199254740992")).toBe(false);
      expect(tracked.compareValues("1", "-1")).toBe(false);
    });

    it("treats the column's padded read, leading zeros and -0 as the same decimal", () => {
      expect(tracked.compareValues("12.5", "12.500000000")).toBe(true);
      expect(tracked.compareValues("-0.05", "-0.050000000")).toBe(true);
      expect(tracked.compareValues("007.10", "7.1")).toBe(true);
      expect(tracked.compareValues("-0.000", "0")).toBe(true);
      expect(tracked.compareValues("3", "3.0")).toBe(true);
    });

    it("compares null and undefined only with themselves", () => {
      expect(tracked.compareValues(null as unknown as string, null as unknown as string)).toBe(
        true,
      );
      expect(tracked.compareValues(null as unknown as string, "0")).toBe(false);
      expect(tracked.compareValues(undefined as unknown as string, "0")).toBe(false);
    });
  });
});
