/**
 * Stackra file contract:
 * Purpose: `TrustedLicenceTime`, what `trustedLicenceTime` answers: the time the offline standing is judged at, and
 *          whether the local clock ran behind the trusted floor by more than the tolerance (a clock set back).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0178 (decision 4, amendment 2026-12-09).
 */

/** The time a licence standing is judged at. */
export interface TrustedLicenceTime {
  /** The later of the local clock and the trusted floor (the stored mark, the file's `issued`, a verified time). */
  readonly at: Date;

  /** True when the local clock is behind the trusted floor by more than the tolerance. */
  readonly rolledBack: boolean;
}
