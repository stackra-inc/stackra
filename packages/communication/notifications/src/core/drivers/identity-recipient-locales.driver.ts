/**
 * Stackra file contract:
 * Purpose: the `identity` driver of the `RecipientLocales` port, the default of config `notifications.localeDriver`:
 *          reads each principal's language from the host's `IdentityResolver` (`principalOf(id).locale`), so the
 *          `notifications` `Notifier` driver renders each mail in the recipient's own language (STA-3543 lane G).
 * Boundary: the only class of this package that injects `IdentityResolver`, so only a host that selects it must bind
 *           one (by hosting `@stackra/identity`, or with its own driver over a remote identity service); a host that
 *           selects `default_locale` never builds it (STA-3601). A principal identity refuses for good (a
 *           non-retryable refusal: unknown, or no verified address) answers `undefined`, so its mail goes in the
 *           default locale and the target service still answers for its address; any other failure (an outage, a
 *           retryable refusal) is rethrown, so the caller queues nothing. It reads the locale only, never the
 *           address (ADR 0134).
 * Runtime: isomorphic
 * Governing contract: ADR 0414 (decision 1: the principal's locale); ADR 0134 (personal data is resolved, not
 *                     copied); ADR 0266 (decision 5); ADR 0294 (decisions 16 and 17); STA-3543 (lane G); STA-3601.
 */
import { Driver } from "@stackra/container";
import type { IdentityResolver, PublicId } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";

import { RecipientLocales } from "#contracts/ports/recipient-locales.port";

/**
 * Each principal's language, from identity.
 *
 * @example
 * const locales = new IdentityRecipientLocalesDriver(identity);
 * await locales.localeOf(principalId); // "ar-SA"
 */
export class IdentityRecipientLocalesDriver extends Driver(RecipientLocales) {
  /** Answers who a principal is, from the identity provider. */
  private readonly identity: IdentityResolver;

  /**
   * @param identity - the host's identity resolver, local or over a remote identity service.
   */
  constructor(identity: IdentityResolver) {
    super();
    this.identity = identity;
  }

  /**
   * The language identity holds for `principalId`; `undefined` when identity refuses that principal for good.
   *
   * @throws when identity cannot answer now (an outage, a retryable refusal).
   */
  async localeOf(principalId: PublicId<"usr">): Promise<string | undefined> {
    try {
      const { locale } = await this.identity.principalOf(principalId);
      return locale;
    } catch (error) {
      if (isRefusal(error) && !error.retryable) return undefined;
      throw error;
    }
  }
}
