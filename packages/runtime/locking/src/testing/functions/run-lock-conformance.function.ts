/**
 * Stackra file contract:
 * Purpose: `runLockConformance(make, options?)`, the shared `LockDriver` conformance suite of @stackra/locking: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases:
 *          - `lock.exclusive`: a held key cannot be acquired by another owner until it is released or its ttl lapses.
 *          - `lock.all-or-none`: acquiring several keys takes all or none: one held key fails the whole set and takes nothing.
 *          - `lock.fencing`: each successful acquire of a key returns a token greater than every earlier token of that key.
 *          - `lock.renew`: `renew` extends a live lease and answers false for a lapsed or released one.
 *          - `lock.release-own`: `release` frees only the lease it is given; a stale lease never frees a newer holder.
 *          - `lock.ttl`: a lease not renewed is free after its ttl.
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Postgres driver over a
 *           disposable database in the integration tier, a Workers driver through Miniflare in the `worker` tier. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { LockDriver } from "#contracts/index";
import type { LockConformanceResult } from "#testing/types/lock-conformance-result.type";

/**
 * Runs the suite on a fresh driver; two calls share one backing store (two isolates of one Worker).
 *
 * @throws Error always, until lane `cache-locks` (STA-3397) fills it.
 * @example
 * const results = await runLockConformance(make);
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export function runLockConformance(
  _make: () => LockDriver | Promise<LockDriver>,
  _options: { readonly skip?: readonly string[] } = {},
): Promise<LockConformanceResult[]> {
  throw new Error("not implemented in contract: runLockConformance (STA-3397, lane cache-locks)");
}
