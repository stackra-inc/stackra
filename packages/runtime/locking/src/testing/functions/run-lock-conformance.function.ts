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
 *           documents it cannot meet (with the reason in its own file contract); a skipped case is left out of the
 *           results. Every driver `make` gives within one run shares one backing store; keys carry a fresh run id, so
 *           a store shared with other tests is safe. Every holder a case opens is ended after it, pass or fail.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import { Duration } from "@stackra/contracts";

import type { LockDriver } from "#contracts/index";
import { LOCK_CONFORMANCE_CASES } from "#testing/constants/lock-conformance-cases.constant";
import { holdLock } from "#testing/functions/hold-lock.function";
import type { HeldLock } from "#testing/types/held-lock.type";
import type { LockConformanceOptions } from "#testing/types/lock-conformance-options.type";
import type { LockConformanceResult } from "#testing/types/lock-conformance-result.type";

/** The lapse cases' lease when the caller names none. */
const DEFAULT_LAPSE = Duration.parse("300ms");

/** Resolves after `milliseconds` of real time. */
const sleep = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/**
 * Runs the suite; two calls of `make` share one backing store (two isolates of one Worker, two processes of a member).
 *
 * @example
 * const results = await runLockConformance(() => new MemoryLockDriver(clock), {
 *   elapse: async (milliseconds) => clock.advance(milliseconds),
 * });
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export async function runLockConformance(
  make: () => LockDriver | Promise<LockDriver>,
  options: LockConformanceOptions = {},
): Promise<LockConformanceResult[]> {
  const lapse = options.lapse ?? DEFAULT_LAPSE;
  const elapse = options.elapse ?? sleep;
  const results: LockConformanceResult[] = [];
  for (const conformance of LOCK_CONFORMANCE_CASES) {
    if (options.skip?.includes(conformance.id) === true) continue;
    const run = crypto.randomUUID();
    const holders: HeldLock[] = [];
    let mismatches: string[];
    try {
      // oxlint-disable-next-line no-await-in-loop -- cases share the store, so they run one after the other
      mismatches = await conformance.run({
        make: async () => make(),
        key: (name) => `conformance:${run}:${name}`,
        hold: async (driver, keys, owner, ttl) => {
          const held = await holdLock(driver, keys, owner, ttl);
          holders.push(held);
          return held;
        },
        lapse,
        elapse,
      });
    } catch (error) {
      mismatches = [`threw: ${error instanceof Error ? error.message : String(error)}`];
    } finally {
      // oxlint-disable-next-line no-await-in-loop -- the next case starts only once this case's holders let go
      await Promise.allSettled(holders.map((held) => held.end()));
    }
    results.push({ caseId: conformance.id, mismatches });
  }
  return results;
}
