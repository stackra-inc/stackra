/**
 * Stackra file contract:
 * Purpose: unit tests of `IdentityRecipientLocalesDriver`: the `RecipientLocales` port over the host's
 *          `IdentityResolver`, answering each principal's language as identity holds it, `undefined` for a principal
 *          identity refuses for good (`NotFoundError`), and rethrowing any other failure (an outage) so the caller
 *          queues nothing (STA-3543 lane G, STA-3601).
 * Boundary: test only; a stand-in `IdentityResolver` answers each principal's locale.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0414 (decision 1); ADR 0134; STA-3543; STA-3601.
 */
import { IdentityResolver } from "@stackra/contracts";
import type { Email, PublicId, VerifiedPrincipal } from "@stackra/contracts";
import { NotFoundError } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { RecipientLocales } from "#contracts/ports/recipient-locales.port";
import { IdentityRecipientLocalesDriver } from "#core/drivers/identity-recipient-locales.driver";

const ADA: PublicId<"usr"> = "usr_01j9z3k4m5n6p7q8r9s0t1v2w3";
const EVE: PublicId<"usr"> = "usr_01j9z3k4m5n6p7q8r9s0t1v2w7";
const DEE: PublicId<"usr"> = "usr_01j9z3k4m5n6p7q8r9s0t1v2w6";

/** Ada reads Saudi Arabic; Eve has no account (a refusal for good); asking for Dee fails as an outage would. */
class StandInIdentityResolver extends IdentityResolver {
  readonly asked: string[] = [];

  async emailOf(principalId: PublicId<"usr">): Promise<Email> {
    return (await this.principalOf(principalId)).email;
  }

  async principalOf(principalId: PublicId<"usr">): Promise<VerifiedPrincipal> {
    this.asked.push(principalId);
    if (principalId === EVE) throw NotFoundError.create();
    if (principalId === DEE) throw new Error("identity is unavailable");
    return { id: principalId, email: `${principalId}@example.com` as Email, locale: "ar-SA" };
  }

  async principalByVerifiedEmail(): Promise<VerifiedPrincipal | null> {
    return null;
  }
}

describe("IdentityRecipientLocalesDriver", () => {
  it("is the RecipientLocales port", () => {
    expect(new IdentityRecipientLocalesDriver(new StandInIdentityResolver())).toBeInstanceOf(
      RecipientLocales,
    );
  });

  it("answers the language identity holds for a principal", async () => {
    const identity = new StandInIdentityResolver();
    await expect(new IdentityRecipientLocalesDriver(identity).localeOf(ADA)).resolves.toBe("ar-SA");
    expect(identity.asked).toEqual([ADA]);
  });

  it("answers no language for a principal identity refuses for good", async () => {
    const locales = new IdentityRecipientLocalesDriver(new StandInIdentityResolver());
    await expect(locales.localeOf(EVE)).resolves.toBeUndefined();
  });

  it("rethrows when identity cannot answer, so nothing is queued", async () => {
    const locales = new IdentityRecipientLocalesDriver(new StandInIdentityResolver());
    await expect(locales.localeOf(DEE)).rejects.toThrow(/identity is unavailable/);
  });
});
