/**
 * Stackra file contract:
 * Purpose: `runCacheConformance(make, options?)`, the shared `Cache` conformance suite of @stackra/cache: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases:
 *          - `cache.put-get`: a put value reads back equal until its ttl, and is gone after it.
 *          - `cache.forget`: `forget` removes the key and nothing else.
 *          - `cache.tags`: `forgetTag` removes every key put with that tag and no other.
 *          - `cache.remember`: `remember` loads once on a miss and serves the stored value after.
 *          - `cache.add`: `add` stores only when the key is absent and answers whether it did; a driver with no set-if-absent rejects with a clear error and declares the case skipped.
 *          - `cache.namespace`: two namespaces never read each other's keys.
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Postgres driver over a
 *           disposable database in the integration tier, a Workers driver through Miniflare in the `worker` tier. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract); a skipped case is left out of the
 *           results. `make` is called once per case with the harness (a namespace the suite moves, starting at a
 *           name unique to the run, and a clock that starts now and only moves when the suite moves it); the cache it
 *           gives must read both and use no lifetime jitter.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269;
 *                     ADR 0150 (decision 2's enforcement: the namespace case).
 */
import { Clock } from "@stackra/contracts";

import type { Cache } from "#contracts/index";
import { CacheNamespace } from "#contracts/index";
import { CACHE_CONFORMANCE_CASES } from "#testing/constants/cache-conformance-cases.constant";
import type { CacheConformanceHarness } from "#testing/types/cache-conformance-harness.type";
import type { CacheConformanceResult } from "#testing/types/cache-conformance-result.type";

/**
 * Runs the suite on a fresh cache over an empty store, with a controllable clock.
 *
 * @example
 * const results = await runCacheConformance(({ namespace, clock }) =>
 *   new MemoryCacheDriver(buildConfig(CacheConfig), namespace, clock, new NoneCacheMetricsDriver()),
 * );
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export async function runCacheConformance(
  make: (harness: CacheConformanceHarness) => Cache | Promise<Cache>,
  options: { readonly skip?: readonly string[] } = {},
): Promise<CacheConformanceResult[]> {
  const results: CacheConformanceResult[] = [];
  for (const conformance of CACHE_CONFORMANCE_CASES) {
    if (options.skip?.includes(conformance.id) === true) continue;
    // A namespace prefix of this case of this run, so a store shared with other runs or tests is safe.
    const run = `conformance-${crypto.randomUUID()}-`;
    const state = { namespace: `${run}a`, time: Date.now() };
    const namespace = new (class extends CacheNamespace {
      current(): string {
        return state.namespace;
      }
    })();
    const clock = new (class extends Clock {
      now(): Date {
        return new Date(state.time);
      }
    })();
    let mismatches: string[];
    try {
      // oxlint-disable-next-line no-await-in-loop -- cases may share one store, so they run one after the other
      const cache = await make({ namespace, clock });
      // oxlint-disable-next-line no-await-in-loop -- each case runs on its own cache, after the one before
      mismatches = await conformance.run({
        cache,
        use: (name) => {
          state.namespace = name === "" ? "" : run + name;
        },
        advance: (milliseconds) => {
          state.time += milliseconds;
        },
      });
    } catch (error) {
      mismatches = [`threw: ${error instanceof Error ? error.message : String(error)}`];
    }
    results.push({ caseId: conformance.id, mismatches });
  }
  return results;
}
