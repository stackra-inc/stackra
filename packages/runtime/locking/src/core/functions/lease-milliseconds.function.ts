/**
 * Stackra file contract:
 * Purpose: `leaseMilliseconds(ttl)`, a lock lease's ttl in milliseconds, refused when it is not longer than zero: a
 *          lease that lapses at once guards nothing. `Locks` and the `durable_object` driver read a ttl through it.
 * Boundary: pure; never rounds (a driver that needs whole milliseconds rounds what it returns).
 * Runtime: isomorphic
 * Governing contract: ADR 0149 (decisions 1 to 3); ADR 0103 (decision 1).
 */
import { Duration } from "@stackra/contracts";

/**
 * The milliseconds of `ttl`.
 *
 * @throws RangeError when `ttl` is not longer than zero.
 * @example
 * leaseMilliseconds(Duration.parse("2s")); // 2000
 */
export function leaseMilliseconds(ttl: Duration): number {
  const milliseconds = Duration.toMilliseconds(ttl);
  if (!(milliseconds > 0)) throw new RangeError(`A lock's ttl is longer than zero, not ${ttl}`);
  return milliseconds;
}
