/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./contracts` entry: its ports and enums are exported, and `.` exports none
 *          of them; the enums hold exactly their codes.
 * Boundary: test only; imports the stand-in barrels through their aliases.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 15); ADR 0231 (snake_case codes); STA-3541.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import * as contracts from "#contracts/index";
import * as core from "#core/index";

describe("@stackra/subscriptions/contracts", () => {
  it("exports exactly its ports and enums", () => {
    expect(Object.keys(contracts).sort()).toEqual([
      "BillingInterval",
      "CreditBalances",
      "RenewalOutcome",
      "SubscriptionPayments",
      "SubscriptionPlans",
      "SubscriptionStatus",
      "Subscriptions",
    ]);
  });

  it("is the only entry that exports them", () => {
    for (const name of Object.keys(contracts)) expect(name in core).toBe(false);
  });

  it("holds exactly the codes of each word", () => {
    expect(Enum.values(contracts.BillingInterval)).toEqual(["day", "week", "month", "year"]);
    expect(Enum.values(contracts.SubscriptionStatus)).toEqual([
      "incomplete",
      "trialing",
      "active",
      "past_due",
      "paused",
      "canceled",
    ]);
    expect(Enum.values(contracts.RenewalOutcome)).toEqual(["paid", "failed", "pending"]);
  });
});
