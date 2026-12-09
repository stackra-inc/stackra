/**
 * Stackra file contract:
 * Purpose: `trustedLicenceTime`, the time an offline licence standing is judged at (STA-3976 F9 of the 9 December
 *          2026 security audit). The local clock alone can be set back to keep an expired licence `active`, so the
 *          standing runs at the latest of: the local clock, the stored high-water mark (the latest time this install has
 *          seen), the licence file's signed `issued` time, and a time a server verified (an online check's answer).
 *          The new latest time is written back as the mark. A clock behind that floor by more than the tolerance is
 *          reported as `rolledBack`, which `trustedLicenceStanding` turns into at most `grace`.
 * Boundary: reads and writes only the given `LicenceClockStore`; no network and no clock of its own (`now` is a
 *           parameter). A verified time replaces the mark even when it is earlier, so a mark pushed forward by a clock
 *           once set too far ahead heals at the next online check; without one the mark only moves forward.
 * Runtime: isomorphic
 * Governing contract: ADR 0178 (decision 4, amendment 2026-12-09); LicensingConfig `clockToleranceSeconds`.
 */
import { Duration } from "@stackra/contracts";

import type { LicenceClockStore } from "#core/types/licence-clock-store.type";
import type { TrustedLicenceTime } from "#core/types/trusted-licence-time.type";
import type { TrustedLicenceTimeOptions } from "#core/types/trusted-licence-time-options.type";

/** The latest of the given times, ignoring missing and invalid ones; `undefined` when none is valid. */
const latest = (...times: (Date | undefined)[]): number | undefined => {
  const valid = times.flatMap((t) =>
    t === undefined || Number.isNaN(t.getTime()) ? [] : [t.getTime()],
  );
  return valid.length === 0 ? undefined : Math.max(...valid);
};

/**
 * The trusted time to judge a licence at, and whether the local clock was set back.
 *
 * @example
 * const trusted = await trustedLicenceTime(store, {
 *   now: clock.now(),
 *   tolerance: Duration.seconds(config.clockToleranceSeconds),
 *   licence,
 * });
 * trustedLicenceStanding(licence, Duration.days(14), trusted); // never `active` on a clock set back
 * @throws RangeError when `tolerance` is not a duration of zero or more, or `now` is not a valid date.
 */
export async function trustedLicenceTime(
  store: LicenceClockStore,
  options: TrustedLicenceTimeOptions,
): Promise<TrustedLicenceTime> {
  const toleranceMilliseconds = Duration.toMilliseconds(options.tolerance);
  if (!(toleranceMilliseconds >= 0))
    throw new RangeError(
      `trustedLicenceTime needs a tolerance of zero or more, got "${options.tolerance}"`,
    );
  const now = options.now.getTime();
  if (Number.isNaN(now)) throw new RangeError("trustedLicenceTime needs a valid `now`");
  const stored = await store.read();
  // A server-verified time is authoritative: it replaces the mark rather than joining the max, so it can also heal a
  // mark that a clock once set too far ahead pushed forward.
  const mark = options.verifiedAt === undefined ? stored : options.verifiedAt;
  const floor = latest(mark, options.licence?.issued);
  const at = Math.max(now, floor ?? now);
  if (stored === undefined || at !== stored.getTime()) await store.write(new Date(at));
  return {
    at: new Date(at),
    rolledBack: floor !== undefined && floor - now > toleranceMilliseconds,
  };
}
