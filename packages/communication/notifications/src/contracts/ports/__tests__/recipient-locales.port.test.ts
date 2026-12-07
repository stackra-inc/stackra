/**
 * Stackra file contract:
 * Purpose: unit and type tests of `RecipientLocales`: a port (abstract, `Port`-branded) whose `localeOf` takes a
 *          principal id and answers a language tag or `undefined`, implemented by a driver with
 *          `Driver(RecipientLocales)` (STA-3601). Its `DriverName` is tested with `NotificationsOptions`.
 * Boundary: test only; the driver is a minimal stand-in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 4, 16 and 17); STA-3601.
 */
import { Driver } from "@stackra/container";
import { Port, type PublicId } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { RecipientLocales } from "#contracts/ports/recipient-locales.port";

const ADA: PublicId<"usr"> = "usr_01j9z3k4m5n6p7q8r9s0t1v2w3";

/** Everyone reads Arabic. */
class ArabicRecipientLocalesDriver extends Driver(RecipientLocales) {
  async localeOf(): Promise<string | undefined> {
    return "ar";
  }
}

describe("RecipientLocales", () => {
  it("is a port a driver implements", async () => {
    const locales: RecipientLocales = new ArabicRecipientLocalesDriver();
    expect(locales).toBeInstanceOf(RecipientLocales);
    expect(locales).toBeInstanceOf(Port);
    await expect(locales.localeOf(ADA)).resolves.toBe("ar");
  });

  it("types localeOf as a principal to a language tag or none", () => {
    expectTypeOf<RecipientLocales["localeOf"]>().parameters.toEqualTypeOf<[PublicId<"usr">]>();
    expectTypeOf<RecipientLocales["localeOf"]>().returns.toEqualTypeOf<
      Promise<string | undefined>
    >();
  });
});
