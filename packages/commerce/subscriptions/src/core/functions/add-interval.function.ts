/**
 * Stackra file contract:
 * Purpose: `addInterval`, a date moved forward by `count` billing intervals in UTC: days and weeks add exactly; months
 *          and years keep the day of the month, clamped to the month's last day (31 January plus a month is the last
 *          day of February), so a period never skips a month.
 * Boundary: a pure function on UTC calendar fields; the time of day is kept.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (renewals).
 */
import { BillingInterval } from "#contracts/enums/billing-interval.enum";

/** The day count of `month` (0 to 11) in `year`. */
function daysIn(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/**
 * `from` plus `count` intervals.
 *
 * @example
 * addInterval(new Date("2026-01-31T09:00:00Z"), BillingInterval.Month, 1); // 2026-02-28T09:00:00Z
 */
export function addInterval(from: Date, interval: BillingInterval, count: number): Date {
  if (interval === BillingInterval.Day) return new Date(from.getTime() + count * 86_400_000);
  if (interval === BillingInterval.Week) return new Date(from.getTime() + count * 7 * 86_400_000);
  const months = interval === BillingInterval.Year ? count * 12 : count;
  const total = from.getUTCMonth() + months;
  const year = from.getUTCFullYear() + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const day = Math.min(from.getUTCDate(), daysIn(year, month));
  return new Date(
    Date.UTC(
      year,
      month,
      day,
      from.getUTCHours(),
      from.getUTCMinutes(),
      from.getUTCSeconds(),
      from.getUTCMilliseconds(),
    ),
  );
}
