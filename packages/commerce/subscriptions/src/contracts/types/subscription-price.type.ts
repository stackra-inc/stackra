/**
 * Stackra file contract:
 * Purpose: `SubscriptionPrice`, one way to pay for a plan: the amount per period, the period (interval and count),
 *          and the free trial days.
 * Boundary: a type only. Plans and prices are data the host keeps (a dashboard edits them), served through the
 *           `SubscriptionPlans` port; a price never changes once a subscription uses it (a new price is a new id).
 * Runtime: isomorphic
 * Governing contract: STA-3541 (recurring plans).
 */
import type { Money } from "@stackra/money";

import type { BillingInterval } from "#contracts/enums/billing-interval.enum";

/** A recurring price. */
export interface SubscriptionPrice {
  /** The price's id, e.g. `pro_monthly_sar`. */
  readonly id: string;

  /** The plan it sells, e.g. `pro`; what entitlements key on. */
  readonly planCode: string;

  /** The amount per period. */
  readonly amount: Money;

  /** The period's unit. */
  readonly interval: BillingInterval;

  /** How many units one period is (1 to 12). */
  readonly intervalCount: number;

  /** Free days before the first charge; 0 for none. */
  readonly trialDays: number;
}
