/**
 * Stackra file contract:
 * Purpose: the Durable Object driver of the `LockDriver` port (`locking.driver: "durable_object"`): each lock key is
 *          held in the `LockObject` its key hashes to (one of `locking.durableObject.shards` objects of the namespace
 *          bound as `locking.durableObject.binding`), which grants, renews and releases leases with a fencing token
 *          that only grows, so every isolate of every location sees one holder.
 * Boundary: a set of keys spread over shards is taken all or none: a shard that refuses rolls back the shards already
 *           taken. A lease lapses after its ttl on the object's clock, so a crashed isolate never holds a key forever.
 *           `within` runs its work as it is: unlike the `postgres` driver there is no transaction to scope the lease
 *           to. A missing binding fails the boot with a `TypeError` naming the binding. The engine target keeps
 *           `postgres` or `valkey`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0242 (locking port).
 */
import { Driver } from "@stackra/container";
import type { Duration } from "@stackra/contracts";

import type { LockingConfig } from "#config/locking.config";
import { LockDriver } from "#contracts/ports/lock-driver.port";
import type { LockLease } from "#contracts/types/lock-lease.type";

/** The message of a stub method that lane `cache-locks` fills. */
const NOT_YET = "not implemented in contract: DurableObjectLockDriver (STA-3397, lane cache-locks)";

/**
 * Holds locks in Durable Objects.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { locking: { driver: durable_object } }
 */
export class DurableObjectLockDriver extends Driver(LockDriver) {
  /** The binding name and shard count (`locking.durableObject`). */
  protected readonly config: LockingConfig;

  /**
   * @param config - `locking.durableObject` names the binding and the shard count.
   */
  constructor(config: LockingConfig) {
    super();
    this.config = config;
  }

  /**
   * `within` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  within<T>(_work: () => Promise<T>): Promise<T> {
    throw new Error(NOT_YET);
  }

  /**
   * `tryAcquire` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  tryAcquire(
    _keys: readonly string[],
    _owner: string,
    _ttl: Duration,
  ): Promise<LockLease | undefined> {
    throw new Error(NOT_YET);
  }

  /**
   * `renew` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  renew(_lease: LockLease, _ttl: Duration): Promise<boolean> {
    throw new Error(NOT_YET);
  }

  /**
   * `release` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  release(_lease: LockLease): Promise<void> {
    throw new Error(NOT_YET);
  }
}
