/**
 * Stackra file contract:
 * Purpose: `isOutboundTimeout`, the check a package's configuration schema runs on an outbound timeout field: a
 *          `Duration` above zero and at most `OUTBOUND_DEFAULTS.maxTimeout` (five minutes).
 * Boundary: a pure predicate, so a zod schema uses it as `z.custom<Duration>(isOutboundTimeout)` without this package
 *           depending on zod. A wrong value fails at boot, never at the first call.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O2, STA-3923); ADR 0294 (decision 26).
 */
import { Duration } from "@stackra/contracts";

import { OUTBOUND_DEFAULTS } from "#core/constants/outbound-defaults.constant";

/**
 * Whether `value` is a usable outbound timeout.
 *
 * @example
 * posthogTimeout: z.custom<Duration>(isOutboundTimeout, { message: "posthogTimeout is a Duration up to 5 minutes" })
 *   .default(OUTBOUND_DEFAULTS.timeout),
 */
export function isOutboundTimeout(value: unknown): value is Duration {
  if (typeof value !== "string") return false;
  // NaN for anything that is not a duration, so both comparisons below are false.
  const milliseconds = Duration.toMilliseconds(value as Duration);
  return milliseconds > 0 && milliseconds <= Duration.toMilliseconds(OUTBOUND_DEFAULTS.maxTimeout);
}
