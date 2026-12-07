/**
 * Stackra file contract:
 * Purpose: unit tests of `DefaultLocaleRecipientLocalesDriver`: the `RecipientLocales` port with no dependency,
 *          answering no language for any principal, so a service whose identity is remote sends every mail in its
 *          default locale without binding `IdentityResolver` (STA-3601).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0266 (decision 5); STA-3601.
 */
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RecipientLocales } from "#contracts/ports/recipient-locales.port";
import { DefaultLocaleRecipientLocalesDriver } from "#core/drivers/default-locale-recipient-locales.driver";

const ADA: PublicId<"usr"> = "usr_01j9z3k4m5n6p7q8r9s0t1v2w3";

describe("DefaultLocaleRecipientLocalesDriver", () => {
  it("is the RecipientLocales port, built with no dependency", () => {
    expect(new DefaultLocaleRecipientLocalesDriver()).toBeInstanceOf(RecipientLocales);
    expect(DefaultLocaleRecipientLocalesDriver.length).toBe(0);
  });

  it("answers no language, so the caller writes in its default locale", async () => {
    await expect(new DefaultLocaleRecipientLocalesDriver().localeOf(ADA)).resolves.toBeUndefined();
  });
});
