/**
 * Stackra file contract:
 * Purpose: `holdLock(driver, keys, owner, ttl)`, one holder of the lock conformance suite: it opens the driver's
 *          `within`, tries the keys once, and keeps the `within` open until `end` releases the lease, so the lock
 *          stays held for as long as the holder exists, whichever way the driver scopes its locks.
 * Boundary: test code in the `./testing` entry, free of any test framework. The suite calls it from its own async
 *           context, never from inside another holder's `within`, so a driver that keeps a transaction in its context
 *           (Postgres) gives each holder its own transaction and connection. A failure before the acquire answered
 *           rejects at once; a failure after it rejects `end`.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { Duration } from "@stackra/contracts";

import type { LockDriver, LockLease } from "#contracts/index";
import type { HeldLock } from "#testing/types/held-lock.type";

/**
 * A holder of `keys` for `owner`, or of nothing when a key is busy.
 *
 * @example
 * const held = await holdLock(driver, ["job:1"], "owner-a", Duration.minutes(1));
 * await held.end();
 */
export async function holdLock(
  driver: LockDriver,
  keys: readonly string[],
  owner: string,
  ttl: Duration,
): Promise<HeldLock> {
  let finish: (() => void) | undefined;
  const ended = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let answer: ((lease: LockLease | undefined) => void) | undefined;
  const acquired = new Promise<LockLease | undefined>((resolve) => {
    answer = resolve;
  });
  const done = driver.within(async () => {
    const lease = await driver.tryAcquire(keys, owner, ttl);
    answer?.(lease);
    if (lease === undefined) return;
    await ended;
    await driver.release(lease);
  });
  // Marks the rejection handled here; `end` still hands it to whoever awaits it.
  done.catch(() => undefined);
  const lease = await Promise.race([acquired, done.then(() => acquired)]);
  let closing: Promise<void> | undefined;
  return {
    lease,
    end: () => {
      if (closing === undefined) {
        finish?.();
        closing = done;
      }
      return closing;
    },
  };
}
