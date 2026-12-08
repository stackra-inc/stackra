/**
 * Stackra file contract:
 * Purpose: `subscriptionRulesOf`, the resolved `SubscriptionsSettings` as `SubscriptionRules`: the retry days read
 *          from their text, deduplicated and ascending, each 1 to 365.
 * Boundary: a pure function; values outside 1 to 365 are dropped.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */
import type { SubscriptionsSettings } from "#core/subscriptions.settings";
import type { SubscriptionRules } from "#core/types/subscription-rules.type";

/**
 * The rules of `settings`.
 *
 * @example
 * subscriptionRulesOf({ dunningRetryDays: "3, 1, 7", graceDays: 7 }); // { retryDays: [1, 3, 7], graceDays: 7 }
 */
export function subscriptionRulesOf(
  settings: Pick<SubscriptionsSettings, "dunningRetryDays" | "graceDays">,
): SubscriptionRules {
  const days = settings.dunningRetryDays
    .split(/[\s,]+/u)
    .filter((part) => part !== "")
    .map(Number)
    .filter((day) => Number.isInteger(day) && day >= 1 && day <= 365);
  return { retryDays: [...new Set(days)].toSorted((a, b) => a - b), graceDays: settings.graceDays };
}
