/**
 * Stackra file contract:
 * Purpose: `CspWaiver`, the value of `CspConfig.waiver`: why a deployed environment keeps a report-only policy or a
 *          short HSTS max-age, and the last day (UTC, `YYYY-MM-DD`) it may (STA-3920).
 * Boundary: a type only; the shipped `CSP_OPTIONS_SCHEMA` checks that `reason` is not blank and `until` is a real
 *           calendar date, and judges the day against the clock when boot builds the configuration.
 * Runtime: isomorphic
 * Governing contract: ADR 0334 (rule 12, note of 2026-12-09); ADR 0237 (edge headers); STA-3920.
 */

/** One dated waiver. */
export type CspWaiver = {
  /** Why the weaker setting is needed, for the reviewer who renews or lets it lapse. */
  reason: string;
  /** The last day the waiver holds, `YYYY-MM-DD` in UTC; the refusals apply again on the day after. */
  until: string;
};
