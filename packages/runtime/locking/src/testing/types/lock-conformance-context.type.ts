/**
 * Stackra file contract:
 * Purpose: `LockConformanceContext`, what one case of the lock conformance suite works with: drivers over one shared
 *          store, keys no other run uses, holders the runner ends after the case, the short lease and the way time
 *          passes.
 * Boundary: a type only, in the `./testing` entry, internal to the suite.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { Duration } from "@stackra/contracts";

import type { LockDriver } from "#contracts/index";
import type { HeldLock } from "#testing/types/held-lock.type";

/** What a case works with. */
export interface LockConformanceContext {
  /** A driver over the run's shared store; two drivers act as two processes (or two isolates of one Worker). */
  readonly make: () => Promise<LockDriver>;

  /** A key named `name` that no other case or run uses. */
  readonly key: (name: string) => string;

  /** Takes `keys` for `owner` inside the driver's `within` and keeps them until `end` (or the end of the case). */
  readonly hold: (
    driver: LockDriver,
    keys: readonly string[],
    owner: string,
    ttl: Duration,
  ) => Promise<HeldLock>;

  /** The short lease the lapse cases wait out. */
  readonly lapse: Duration;

  /** Lets `milliseconds` pass for the driver. */
  readonly elapse: (milliseconds: number) => Promise<void>;
}
