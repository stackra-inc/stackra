/**
 * Stackra file contract:
 * Purpose: unit and type tests of `decimal()`: plain decimal text passes unchanged (trailing zeros and more digits than
 *          a double holds included), and an exponent, a `+`, spaces, `NaN`, `Infinity`, a comma and a JSON `number`
 *          fail; the output is the contracts `Decimal`.
 * Boundary: test only; imports the subject through its `#core` alias and the runner through @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0133 (decision 2, as
 *                     amended 2026-11-26); STA-1414.
 */
import type { Decimal } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import type { z } from "zod";

import { decimal } from "#core/functions/decimal.function";

describe("decimal()", () => {
  it.each(["0", "12.50", "-0.0254", "0.0500", "12345678901234567890.123456789", "007"])(
    "accepts %s unchanged",
    (value) => {
      expect(decimal().parse(value)).toBe(value);
    },
  );

  it.each(["1e3", "+1", " 1", "1 ", "NaN", "Infinity", "1,5", "1.", ".5", "-", "", 0.1, 12])(
    "refuses %j",
    (value) => {
      expect(decimal().safeParse(value).success).toBe(false);
    },
  );

  it("outputs Decimal", () => {
    expectTypeOf<z.output<ReturnType<typeof decimal>>>().toEqualTypeOf<Decimal>();
  });
});
