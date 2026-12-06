/**
 * Stackra file contract:
 * Purpose: `CacheConformanceHarness`, what `runCacheConformance` hands the factory of the cache under test: the
 *          namespace the cache must read on every call (the suite moves it between calls, as a scoped deployment's
 *          driver sees the call's scope) and the clock the cache must read expiry from (the suite moves it forward).
 * Boundary: a type only, in the `./testing` entry. A factory builds its driver over these two and no lifetime jitter,
 *           so every lifetime the suite checks is exact.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0150.
 */
import type { Clock } from "@stackra/contracts";

import type { CacheNamespace } from "#contracts/index";

/** The namespace and clock a cache under test runs on. */
export interface CacheConformanceHarness {
  /** The namespace of each call; the suite moves it between calls. */
  readonly namespace: CacheNamespace;

  /** The time source of expiry; the suite moves it forward. */
  readonly clock: Clock;
}
