/**
 * Stackra file contract:
 * Purpose: `BillingInterval`, the unit of a price's billing period: day, week, month or year (with a count, so
 *          "every 3 months" is `month` times 3).
 * Boundary: an `Enum.of` value plus the type of the same name; `addInterval` moves a date by it, keeping the day of
 *           the month where it exists (31 January plus a month is 28 or 29 February). Labels are
 *           `subscriptions::enums.billing_interval.<code>`.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (recurring plans).
 */
import { Enum } from "@stackra/contracts";

/**
 * The billing units.
 *
 * @example
 * const end = addInterval(start, BillingInterval.Month, 1);
 */
export const BillingInterval = Enum.of({
  /** Every day. */
  Day: "day",
  /** Every week. */
  Week: "week",
  /** Every month, on the same day where it exists. */
  Month: "month",
  /** Every year, on the same date where it exists. */
  Year: "year",
});

/** One of the codes above. */
export type BillingInterval = Enum.Value<typeof BillingInterval>;
