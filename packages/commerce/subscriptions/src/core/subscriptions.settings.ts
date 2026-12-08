/**
 * Stackra file contract:
 * Purpose: `SubscriptionsSettings`, the billing settings an admin edits on the dashboard without a deploy: the
 *          dunning retry days after a failed renewal, and the grace days a past-due customer keeps access.
 * Boundary: this package's one settings group; its key is `subscriptions` and its settings
 *           `subscriptions.dunningRetryDays` and `subscriptions.graceDays`. A setting value is a scalar, so the retry
 *           days are one text of whole days after the first failure, ascending (`1, 3, 5, 7`): one retry each, and
 *           the subscription is canceled when the last fails. Resolved through the settings cascade (the platform's
 *           default, then a scope node below). Never a secret. `subscriptionRulesOf` turns the group into the
 *           `SubscriptionRules` the service takes. It registers its schema when the module loads (STA-339).
 * Runtime: isomorphic
 * Governing contract: STA-3541 (dunning); ADR 0307 (rules 22 to 24); ADR 0294 (decisions 16 and 20); ADR 0323.
 */
import { SettingScope, Settings } from "@stackra/settings";
import { Int, registerSchemas, Str } from "@stackra/validation";
import { z } from "zod";

import { RETRY_DAYS_PATTERN } from "#core/constants/retry-days-pattern.constant";

/**
 * The billing settings.
 *
 * @example
 * const rules = subscriptionRulesOf(await this.settings.get(SubscriptionsSettings));
 */
export class SubscriptionsSettings extends Settings({
  scopes: [SettingScope.Platform, SettingScope.Node],
}) {
  /** Days after the first failed renewal on which dunning retries, ascending. */
  @Str({ max: 200 })
  dunningRetryDays = "1, 3, 5, 7";

  /** Days a past-due customer keeps access while dunning retries. */
  @Int({
    min: 0,
    max: 60,
  })
  graceDays = 7;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    SubscriptionsSettings,
    z.object({
      dunningRetryDays: z.string().max(200).regex(RETRY_DAYS_PATTERN).default("1, 3, 5, 7"),
      graceDays: z.number().int().min(0).max(60).default(7),
    }),
  ],
]);
