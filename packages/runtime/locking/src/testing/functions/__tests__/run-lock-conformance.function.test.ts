/**
 * Stackra file contract:
 * Purpose: the `LockDriver` conformance suite itself: the memory driver passes every case over one shared clock, a
 *          skipped case is left out, a driver that breaks a rule is reported by case id instead of crashing the run,
 *          a driver that throws is a miss of that case, and every holder a case opened is ended after it.
 * Boundary: test only; the memory driver, and subclasses of it that break one rule each. Two drivers of one run share
 *           one memory driver's store by sharing the instance, as two isolates share one Durable Object namespace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import { Clock, Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import type { LockLease } from "#contracts/index";
import { MemoryLockDriver } from "#core/drivers/memory-lock.driver";
import { runLockConformance } from "#testing/functions/run-lock-conformance.function";

class ManualClock extends Clock {
  time = Date.parse("2026-12-06T09:00:00.000Z");

  now(): Date {
    return new Date(this.time);
  }
}

/** A memory driver whose every lease carries token 1, while it still frees and renews the real lease. */
class FlatTokenDriver extends MemoryLockDriver {
  /** The real lease behind each handed-out one, by owner and keys. */
  private readonly real = new Map<string, LockLease>();

  override async tryAcquire(
    keys: readonly string[],
    owner: string,
    ttl: Duration,
  ): Promise<LockLease | undefined> {
    const lease = await super.tryAcquire(keys, owner, ttl);
    if (lease === undefined) return undefined;
    this.real.set(`${owner}|${keys.join(",")}`, lease);
    return { ...lease, token: 1 };
  }

  override renew(lease: LockLease, ttl: Duration): Promise<boolean> {
    return super.renew(this.realOf(lease), ttl);
  }

  override release(lease: LockLease): Promise<void> {
    return super.release(this.realOf(lease));
  }

  private realOf(lease: LockLease): LockLease {
    return this.real.get(`${lease.owner}|${lease.keys.join(",")}`) ?? lease;
  }
}

/** A memory driver whose release frees whatever holds the keys, whoever it is. */
class CarelessReleaseDriver extends MemoryLockDriver {
  /** The leases handed out, newest last. */
  readonly leases: LockLease[] = [];

  override async tryAcquire(
    keys: readonly string[],
    owner: string,
    ttl: Duration,
  ): Promise<LockLease | undefined> {
    const lease = await super.tryAcquire(keys, owner, ttl);
    if (lease !== undefined) this.leases.push(lease);
    return lease;
  }

  override async release(lease: LockLease): Promise<void> {
    for (const held of this.leases.filter((other) =>
      other.keys.some((key) => lease.keys.includes(key)),
    ))
      await super.release(held);
  }
}

/** One shared memory driver over a manual clock, and the suite's options for it. */
function memory<T extends MemoryLockDriver>(make: (clock: Clock) => T) {
  const clock = new ManualClock();
  const driver = make(clock);
  return {
    driver,
    options: {
      elapse: async (milliseconds: number) => {
        clock.time += milliseconds;
      },
    },
  };
}

describe(runLockConformance, () => {
  it("passes the memory driver on every case", async () => {
    const { driver, options } = memory((clock) => new MemoryLockDriver(clock));
    const results = await runLockConformance(() => driver, options);
    expect(results.map((result) => result.caseId)).toEqual([
      "lock.exclusive",
      "lock.all-or-none",
      "lock.fencing",
      "lock.renew",
      "lock.release-own",
      "lock.ttl",
    ]);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("leaves out the cases it is told to skip", async () => {
    const { driver, options } = memory((clock) => new MemoryLockDriver(clock));
    const results = await runLockConformance(() => driver, {
      ...options,
      skip: ["lock.renew", "lock.ttl"],
    });
    expect(results.map((result) => result.caseId)).not.toContain("lock.renew");
    expect(results.map((result) => result.caseId)).not.toContain("lock.ttl");
  });

  it("reports tokens that do not grow under lock.fencing", async () => {
    const { driver, options } = memory((clock) => new FlatTokenDriver(clock));
    const results = await runLockConformance(() => driver, options);
    const fencing = results.find((result) => result.caseId === "lock.fencing");
    expect(fencing?.mismatches).toEqual([expect.stringContaining("did not grow")]);
  });

  it("reports a release that frees another lease under lock.release-own", async () => {
    const { driver, options } = memory((clock) => new CarelessReleaseDriver(clock));
    const results = await runLockConformance(() => driver, options);
    const releaseOwn = results.find((result) => result.caseId === "lock.release-own");
    expect(releaseOwn?.mismatches.length).toBeGreaterThan(0);
  });

  it("counts a thrown error as a miss of its case and still ends its holders", async () => {
    const { driver, options } = memory((clock) => new MemoryLockDriver(clock));
    let calls = 0;
    const results = await runLockConformance(() => {
      calls += 1;
      if (calls === 2) throw new Error("the store is down");
      return driver;
    }, options);
    expect(results[0]).toEqual({
      caseId: "lock.exclusive",
      mismatches: ["threw: the store is down"],
    });
    expect(results.slice(1).flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("waits in real time when no elapse is given", async () => {
    const driver = new MemoryLockDriver(
      new (class extends Clock {
        now(): Date {
          return new Date();
        }
      })(),
    );
    const results = await runLockConformance(() => driver, {
      skip: [
        "lock.exclusive",
        "lock.all-or-none",
        "lock.fencing",
        "lock.release-own",
        "lock.renew",
      ],
      lapse: Duration.parse("20ms"),
    });
    expect(results).toEqual([{ caseId: "lock.ttl", mismatches: [] }]);
  });
});
