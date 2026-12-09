/**
 * Stackra file contract:
 * Purpose: `Locks`, the service a module service injects to run work under named server-side locks: `with` waits for
 *          the keys, `tryWith` runs only when they are free at once (one runner of a scheduled job), and both renew the
 *          lease while the work runs and release it when the work ends. When a renewal fails or the store answers that
 *          the lease is gone, the work's `AbortSignal` aborts with `LockLeaseLostError`, `locking.lease_lost` is logged
 *          at error level through the bound `Logger` and counted through the bound `Metrics`, and renewing stops.
 * Boundary: a platform service over the configured `LockDriver` and the `Clock`; callers never name a driver. It sorts
 *           and de-duplicates the keys, so overlapping key sets never wait on each other in a cycle; it waits by polling
 *           the driver's try with backoff, so no driver blocks inside a caller's transaction. A key names its scope
 *           itself when it needs one. The class name is the injected platform name the template uses (as `Search` is
 *           @stackra/search's), so it carries no `Service` suffix. The `Logger` and `Metrics` are read optionally from
 *           the injected `Container` when the lease is lost, so an app without either still boots. Holders must honour
 *           the signal: work that runs past the lost lease runs without the lock, and only the lease's fencing token
 *           still guards its writes. Locks cannot stop work that ignores the signal; it releases nothing early.
 * Runtime: isomorphic
 * Governing contract: ADR 0103 (decision 1); ADR 0149 (decisions 2 and 3; decision 4's method decorator is dropped,
 *                     registry A9); ADR 0294 (decisions 16 and 17: dependencies by constructor type); ADR 0263; owner D10
 *                     2026-10-28 (stackra-223: the contracts `backoffDelay`); ADR 0149 2026-12-09 amendment (the
 *                     lease-lost signal, STA-3965).
 */
import { Service } from "@stackra/container";
import type { Container } from "@stackra/container";
import type { Clock } from "@stackra/contracts";
import { backoffDelay, Duration, Logger, Metrics } from "@stackra/contracts";

import type { LockDriver, LockLease } from "#contracts/index";
import { LOCKING_LOG_EVENTS } from "#core/constants/locking-log-events.constant";
import { LOCKING_METRICS } from "#core/constants/locking-metrics.constant";
import { LockLeaseLostError } from "#core/errors/lock-lease-lost.error";
import { LockUnavailableError } from "#core/errors/lock-unavailable.error";
import { leaseMilliseconds } from "#core/functions/lease-milliseconds.function";
import type { LockedWork } from "#core/types/locked-work.type";

/** The wait between two tries, unchanged by stackra-223: 10 ms doubling (10, 20, 40, 80), then 160 ms. */
const RETRY = Object.freeze({ base: Duration.parse("10ms"), max: Duration.parse("160ms") });

/** The keys sorted, each once. */
const keysOf = (keys: string | readonly string[]): readonly string[] =>
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  [...new Set(typeof keys === "string" ? [keys] : keys)].sort();

/** What `Locks` reads its optional `Logger` and `Metrics` from. */
type Observers = Pick<Container, "has" | "get">;

/** Resolves after `milliseconds`. */
const sleep = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/**
 * Runs work under named locks.
 *
 * @example
 * constructor(locks: Locks) {
 *   super();
 *   this.locks = locks;
 * }
 *
 * const keys = lines.map((line) => StockLevel.lockKey(line.variantId));
 * await this.locks.with(keys, Duration.seconds(5), async (_lease, signal) => {
 *   for (const line of lines) {
 *     signal.throwIfAborted(); // the lease was lost: stop before the next write
 *     await stock.reserve(line);
 *   }
 * });
 */
export class Locks extends Service {
  /** The owner every lease of this process carries. */
  readonly owner: string = crypto.randomUUID();

  /** The configured store. */
  private readonly driver: LockDriver;

  /** The time source of the wait. */
  private readonly clock: Clock;

  /** The container the `Logger` and `Metrics` of a lost lease are read from, when they are bound. */
  private readonly observers: Observers | undefined;

  /**
   * @param driver - the store config `locking.driver` picks.
   * @param clock - the time source of the wait.
   * @param container - the container a lost lease is logged and counted through (none: the signal alone).
   */
  constructor(driver: LockDriver, clock: Clock, container?: Observers) {
    super();
    this.driver = driver;
    this.clock = clock;
    this.observers = container;
  }

  /**
   * Runs `work` holding every key of `keys`, and gives back its result. Waits at most `ttl` for keys another lease
   * holds (a holder that died frees them within it); the lease is renewed every third of `ttl` while `work` runs, and
   * released when it ends, however it ends. `work`'s signal aborts when the lease is lost; `work` must honour it.
   *
   * @throws LockUnavailableError when a key stayed held for the whole wait; `work` did not run.
   * @throws RangeError when `ttl` is zero.
   */
  with<T>(keys: string | readonly string[], ttl: Duration, work: LockedWork<T>): Promise<T> {
    const sorted = keysOf(keys);
    const milliseconds = leaseMilliseconds(ttl);
    return this.driver.within(async () => {
      const lease = await this.acquire(sorted, ttl, milliseconds);
      return this.holding(lease, ttl, milliseconds, work);
    });
  }

  /**
   * Runs `work` holding every key of `keys` only when none is held now, without waiting; `true` when it ran. On a
   * schedule this is "one runner per tick": every instance tries, one runs. `work`'s signal aborts when the lease is
   * lost; `work` must honour it.
   *
   * @throws RangeError when `ttl` is zero.
   */
  tryWith(
    keys: string | readonly string[],
    ttl: Duration,
    work: LockedWork<void>,
  ): Promise<boolean> {
    const sorted = keysOf(keys);
    const milliseconds = leaseMilliseconds(ttl);
    return this.driver.within(async () => {
      const lease = await this.driver.tryAcquire(sorted, this.owner, ttl);
      if (lease === undefined) return false;
      await this.holding(lease, ttl, milliseconds, work);
      return true;
    });
  }

  /**
   * A lease on `keys`, tried until it is taken or `milliseconds` have passed.
   *
   * @throws LockUnavailableError when the wait ran out.
   */
  private async acquire(
    keys: readonly string[],
    ttl: Duration,
    milliseconds: number,
  ): Promise<LockLease> {
    const deadline = this.clock.now().getTime() + milliseconds;
    for (let attempt = 0; ; attempt += 1) {
      // oxlint-disable-next-line no-await-in-loop -- each try waits for the one before it by design
      const lease = await this.driver.tryAcquire(keys, this.owner, ttl);
      if (lease !== undefined) return lease;
      const left = deadline - this.clock.now().getTime();
      if (left <= 0) throw LockUnavailableError.create();
      // oxlint-disable-next-line no-await-in-loop -- the backoff between two tries
      await sleep(Math.min(left, backoffDelay(RETRY, attempt + 1)));
    }
  }

  /**
   * Runs `work` under `lease`, renewing it every third of the TTL, and releases it when `work` ends. A renewal that
   * throws or answers `false` aborts `work`'s signal, logs and counts the loss, and stops renewing.
   */
  private async holding<T>(
    lease: LockLease,
    ttl: Duration,
    milliseconds: number,
    work: LockedWork<T>,
  ): Promise<T> {
    const controller = new AbortController();
    let running = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const renewLater = (): void => {
      timer = setTimeout(() => {
        this.driver.renew(lease, ttl).then(
          (renewed) => {
            if (!running) return;
            if (renewed) renewLater();
            else this.lost(lease, controller);
          },
          (error: unknown) => {
            if (running) this.lost(lease, controller, error);
          },
        );
      }, milliseconds / 3);
    };
    renewLater();
    try {
      return await work(lease, controller.signal);
    } finally {
      running = false;
      clearTimeout(timer);
      await this.driver.release(lease);
    }
  }

  /** Tells the work its lease is gone, and logs and counts the loss through what the container binds. */
  private lost(lease: LockLease, controller: AbortController, cause?: unknown): void {
    controller.abort(new LockLeaseLostError(lease.keys, cause));
    const observers = this.observers;
    if (observers === undefined) return;
    const keys = lease.keys.join(",");
    if (observers.has(Logger))
      observers.get(Logger).error(LOCKING_LOG_EVENTS.leaseLost, {
        keys,
        token: lease.token,
        ...(cause === undefined ? {} : { cause }),
      });
    if (observers.has(Metrics)) observers.get(Metrics).counter(LOCKING_METRICS.leaseLost, 1);
  }
}
