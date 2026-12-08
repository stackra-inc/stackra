/**
 * Stackra file contract:
 * Purpose: unit tests of the subscription helpers: billing intervals (month-end clamping, years, weeks), access by
 *          state and grace, and the settings' defaults and retry-day parsing.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3541.
 */
import { describe, expect, it } from "@stackra/testing";

import { BillingInterval } from "#contracts/enums/billing-interval.enum";
import { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";
import type { Subscription } from "#contracts/types/subscription.type";
import { addInterval } from "#core/functions/add-interval.function";
import { isSubscriptionEntitled } from "#core/functions/is-subscription-entitled.function";
import { subscriptionRulesOf } from "#core/functions/subscription-rules-of.function";
import { SubscriptionsSettings } from "#core/subscriptions.settings";

const t0 = new Date("2026-01-31T09:30:00Z");

/** A subscription in `status`. */
function inState(status: SubscriptionStatus, extra: Partial<Subscription> = {}): Subscription {
  return {
    id: "sub_1",
    customerId: "usr_1",
    market: "sa",
    priceId: "pro",
    status,
    currentPeriodStart: t0,
    currentPeriodEnd: t0,
    cancelAtPeriodEnd: false,
    failedAttempts: 0,
    createdAt: t0,
    ...extra,
  };
}

describe("addInterval", () => {
  it("keeps the day of the month, clamped to the month's end", () => {
    expect(addInterval(t0, BillingInterval.Month, 1)).toEqual(new Date("2026-02-28T09:30:00Z"));
    expect(addInterval(new Date("2028-01-31T00:00:00Z"), BillingInterval.Month, 1)).toEqual(
      new Date("2028-02-29T00:00:00Z"),
    );
    expect(addInterval(t0, BillingInterval.Month, 3)).toEqual(new Date("2026-04-30T09:30:00Z"));
    expect(addInterval(new Date("2026-11-15T00:00:00Z"), BillingInterval.Month, 2)).toEqual(
      new Date("2027-01-15T00:00:00Z"),
    );
  });

  it("adds years, weeks and days", () => {
    expect(addInterval(new Date("2028-02-29T00:00:00Z"), BillingInterval.Year, 1)).toEqual(
      new Date("2029-02-28T00:00:00Z"),
    );
    expect(addInterval(t0, BillingInterval.Week, 2)).toEqual(new Date("2026-02-14T09:30:00Z"));
    expect(addInterval(t0, BillingInterval.Day, 1)).toEqual(new Date("2026-02-01T09:30:00Z"));
  });
});

describe("isSubscriptionEntitled", () => {
  it("grants trialing and active, past due within grace only, and nothing else", () => {
    expect(isSubscriptionEntitled(inState(SubscriptionStatus.Trialing), 7, t0)).toBe(true);
    expect(isSubscriptionEntitled(inState(SubscriptionStatus.Active), 7, t0)).toBe(true);
    const pastDue = inState(SubscriptionStatus.PastDue, { pastDueSince: t0 });
    expect(isSubscriptionEntitled(pastDue, 7, new Date(t0.getTime() + 6 * 86_400_000))).toBe(true);
    expect(isSubscriptionEntitled(pastDue, 7, new Date(t0.getTime() + 7 * 86_400_000))).toBe(false);
    for (const status of [
      SubscriptionStatus.Incomplete,
      SubscriptionStatus.Paused,
      SubscriptionStatus.Canceled,
    ])
      expect(isSubscriptionEntitled(inState(status), 7, t0)).toBe(false);
  });
});

describe("subscriptionRulesOf", () => {
  it("defaults to retries on days 1, 3, 5 and 7 with seven grace days", () => {
    expect(subscriptionRulesOf(new SubscriptionsSettings())).toEqual({
      retryDays: [1, 3, 5, 7],
      graceDays: 7,
    });
  });

  it("sorts, deduplicates and bounds the retry days", () => {
    expect(subscriptionRulesOf({ dunningRetryDays: "7 3,3, 0, 400 1", graceDays: 0 })).toEqual({
      retryDays: [1, 3, 7],
      graceDays: 0,
    });
    expect(subscriptionRulesOf({ dunningRetryDays: "", graceDays: 3 }).retryDays).toEqual([]);
  });
});
