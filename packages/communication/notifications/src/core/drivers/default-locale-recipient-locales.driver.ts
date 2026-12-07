/**
 * Stackra file contract:
 * Purpose: the `default_locale` driver of the `RecipientLocales` port: answers no language for anyone, so the
 *          `notifications` `Notifier` driver writes every mail in the member's default locale. It is what a service
 *          picks (`notifications.localeDriver: default_locale`) when its identity is served remotely and it binds no
 *          `IdentityResolver`: sending then needs neither `@stackra/identity` nor `@stackra/privacy` hosted in it
 *          (STA-3601).
 * Boundary: no dependency, no state, no I/O; it never fails. The default this package's own tests take
 *           (`testDefault`), since it needs nothing bound.
 * Runtime: isomorphic
 * Governing contract: ADR 0266 (decision 5: config picks the driver); ADR 0294 (decisions 16 and 17); ADR 0414
 *                     (decision 1); STA-3601.
 */
import { Driver } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";

import { RecipientLocales } from "#contracts/ports/recipient-locales.port";

/**
 * Every recipient reads the default locale.
 *
 * @example
 * // runway.yaml of a service whose identity is remote
 * // config: { notifications: { driver: notifications, localeDriver: default_locale } }
 * await new DefaultLocaleRecipientLocalesDriver().localeOf(principalId); // undefined
 */
export class DefaultLocaleRecipientLocalesDriver extends Driver(RecipientLocales, {
  testDefault: true,
}) {
  /** No language: the caller writes in its default locale. */
  async localeOf(principalId: PublicId<"usr">): Promise<string | undefined> {
    void principalId;
    return undefined;
  }
}
