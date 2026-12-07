/**
 * Stackra file contract:
 * Purpose: the `RecipientLocales` port: answers the language a principal reads, so the `notifications` `Notifier`
 *          driver renders each mail in it. It is the seam between sending and identity: the driver asks this port,
 *          never `IdentityResolver` directly, so a service that sends notifications does not have to bind identity.
 * Boundary: an abstract class that is its own token, keyed `notifications.RecipientLocales`. Config
 *           `notifications.localeDriver` picks the driver (ADR 0266 decision 5): `identity` (this package's `.`,
 *           over the host's `IdentityResolver`, the default, so a host that binds identity keeps each recipient's
 *           language) or `default_locale` (this package's `.`, no lookup: every mail in the member's default locale,
 *           for a service whose identity is served remotely and binds no `IdentityResolver`, STA-3601). It answers a
 *           language tag as the source holds it (`ar-SA`); matching it to the member's shipped locales is the
 *           caller's. It never answers an address or any other personal data (ADR 0134). A leaf file.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 15, 16 and 17); ADR 0266 (decision 5: config picks the driver); ADR 0414
 *                     (decision 1: the principal's locale); ADR 0134 (personal data is resolved, not copied);
 *                     STA-3543 (lane G); STA-3601 (sending without hosting identity).
 */
import { Port } from "@stackra/contracts";
import type { PublicId } from "@stackra/contracts";

/**
 * The language each principal reads.
 *
 * @example
 * export class ProfileRecipientLocalesDriver extends Driver(RecipientLocales) {
 *   async localeOf(principalId: PublicId<"usr">): Promise<string | undefined> {
 *     return (await this.profiles.find(principalId))?.language;
 *   }
 * }
 */
export abstract class RecipientLocales extends Port {
  /** Type-only port key, so `DriverName<RecipientLocales>` narrows to this port's drivers. */
  declare readonly "~key": "notifications.RecipientLocales";

  /**
   * The language tag `principalId` reads (`ar-SA`), read at the moment of sending.
   *
   * @returns the tag, or `undefined` when the source has none for this principal (it does not look one up, the
   *          principal is unknown, or they set no language): the caller then writes in its default locale.
   * @throws when the source cannot answer now (an outage, a retryable refusal), so the caller queues nothing and its
   *         retry reads the right language.
   */
  abstract localeOf(principalId: PublicId<"usr">): Promise<string | undefined>;
}
