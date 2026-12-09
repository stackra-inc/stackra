/**
 * Stackra file contract:
 * Purpose: `trustedLicenceStanding`, the offline standing at a `TrustedLicenceTime` (STA-3976 F9): `licenceStanding`
 *          at the trusted time, and at most `grace` while the local clock is set back, so turning the clock back
 *          neither keeps an expired licence `active` nor hides the warning.
 * Boundary: pure. It never deletes or hides data; a set-back clock only warns (ADR 0178 decision 4).
 * Runtime: isomorphic
 * Governing contract: ADR 0178 (decision 4, amendment 2026-12-09).
 */
import type { Duration } from "@stackra/contracts";

import { LicenceStanding } from "#core/enums/licence-standing.enum";
import { licenceStanding } from "#core/functions/licence-standing.function";
import type { Licence } from "#core/types/licence.type";
import type { TrustedLicenceTime } from "#core/types/trusted-licence-time.type";

/**
 * Where the install stands at a trusted time.
 *
 * @example
 * const standing = trustedLicenceStanding(licence, Duration.days(14), await trustedLicenceTime(store, options));
 * @throws RangeError when `grace` is not a duration of zero or more.
 */
export function trustedLicenceStanding(
  licence: Pick<Licence, "status" | "expiry" | "fileExpiry"> & Partial<Pick<Licence, "issued">>,
  grace: Duration,
  trusted: TrustedLicenceTime,
): LicenceStanding {
  const standing = licenceStanding(licence, grace, trusted.at);
  return trusted.rolledBack && standing === LicenceStanding.Active
    ? LicenceStanding.Grace
    : standing;
}
