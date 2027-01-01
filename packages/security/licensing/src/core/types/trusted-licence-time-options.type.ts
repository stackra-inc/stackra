/**
 * Stackra file contract:
 * Purpose: `TrustedLicenceTimeOptions`, what `trustedLicenceTime` reads besides its `LicenceClockStore`: the local
 *          clock's time, the set-back tolerance, the verified licence (its signed `issued` is a floor) and a time a
 *          server vouched for.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0178 (decision 4, amendment 2026-12-09).
 */
import type { Duration } from "@stackra/contracts";

import type { Licence } from "#core/types/licence.type";

/** What `trustedLicenceTime` reads besides the store. */
export interface TrustedLicenceTimeOptions {
  /** The local clock's time. */
  readonly now: Date;
  /** How far the local clock may run behind the floor before it counts as set back (clock skew, a restored VM). */
  readonly tolerance: Duration;
  /** The verified licence; its signed `issued` time is a floor. */
  readonly licence?: Pick<Licence, "issued">;
  /** A time a server vouched for (an online check's `Date`, a signed timestamp); it resets the mark. */
  readonly verifiedAt?: Date;
}
