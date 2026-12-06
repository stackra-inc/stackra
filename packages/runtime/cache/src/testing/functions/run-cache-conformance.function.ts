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
 *           documents it cannot meet (with the reason in its own file contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { Cache } from "#contracts/index";
import type { CacheConformanceResult } from "#testing/types/cache-conformance-result.type";

/**
 * Runs the suite on a fresh cache over an empty store, with a controllable clock.
 *
 * @throws Error always, until lane `cache-locks` (STA-3397) fills it.
 * @example
 * const results = await runCacheConformance(make);
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export function runCacheConformance(
  _make: () => Cache | Promise<Cache>,
  _options: { readonly skip?: readonly string[] } = {},
): Promise<CacheConformanceResult[]> {
  throw new Error("not implemented in contract: runCacheConformance (STA-3397, lane cache-locks)");
}
