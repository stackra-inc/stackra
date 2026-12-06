/**
 * Stackra file contract:
 * Purpose: the Durable Object driver of the `LockDriver` port (`locking.driver: "durable_object"`): each lock key is
 *          held in the `LockObject` its key hashes to (one of `locking.durableObject.shards` objects of the namespace
 *          bound as `locking.durableObject.binding`), which grants, renews and releases leases with a fencing token
 *          that only grows, so every isolate of every location sees one holder.
 * Boundary: a lease inside one shard is one request (`acquire` with `commit`). A lease across shards is taken shard by
 *           shard in ascending shard order (so two contenders meet at the same first shard instead of each taking half),
 *           each `acquire` provisional; its token is the largest provisional token, which every shard then `commit`s,
 *           so the token is larger than every earlier lease's on each of its keys. A shard that refuses, a commit that
 *           finds a key lapsed, or a thrown request rolls back (`abort`) every shard already taken: all keys or none. A
 *           thrown request also rolls back the shard it was sent to (single-shard leases too), since a lost answer may
 *           hide a granted hold; `abort` matches the attempt's nonce, so it never touches another attempt's keys.
 *           Renewal and release are by owner and token, so a lapsed holder never extends or frees the next holder's
 *           lock. A lease lapses after its ttl on the object's clock, so a crashed isolate never holds a key forever;
 *           `within` runs its work as it is, since there is no transaction to scope a lease to. A missing binding fails
 *           the boot with a `TypeError` naming it. Shard routing is a stable hash of the key; changing the shard count
 *           moves keys between objects, so it is changed only with no lease in flight (README). A transport fault
 *           rejects the call (never read as "busy"); `Locks` treats a rejected renewal as a lost lease. The engine
 *           target keeps `postgres` or `valkey`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0149 (decisions 1 to 3); ADR 0103 (decisions 1 and 2).
 */
import { Driver } from "@stackra/container";
import { Duration } from "@stackra/contracts";

import type { LockingConfig } from "#config/locking.config";
import { LockDriver } from "#contracts/ports/lock-driver.port";
import type { LockLease } from "#contracts/types/lock-lease.type";
import { callLockObject } from "#worker/functions/call-lock-object.function";
import { shardOf } from "#worker/functions/shard-of.function";
import { workerBinding } from "#worker/functions/worker-binding.function";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";

/** One shard and the keys of a lease it holds, in the lease's key order. */
type ShardKeys = { readonly shard: number; readonly keys: readonly string[] };

/**
 * Holds locks in Durable Objects.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { locking: { driver: durable_object, durableObject: { binding: LOCKS, shards: 16 } } }
 */
export class DurableObjectLockDriver extends Driver(LockDriver) {
  /** The `LockObject` namespace the keys live in. */
  private readonly namespace: DurableObjectNamespaceLike;

  /** How many objects the keys are spread over. */
  private readonly shards: number;

  /**
   * @param config - `locking.durableObject` names the binding and the shard count.
   * @throws TypeError when the Worker has no Durable Object namespace bound under the configured name.
   */
  constructor(config: LockingConfig) {
    super();
    const { binding, shards } = config.durableObject;
    const bound = workerBinding(binding) as Partial<DurableObjectNamespaceLike> | undefined;
    if (typeof bound?.idFromName !== "function" || typeof bound.get !== "function")
      throw new TypeError(
        `The durable_object lock driver needs the LockObject namespace bound as ${binding}: ` +
          "export LockObject from the Worker entry, bind it, or set locking.durableObject.binding",
      );
    this.namespace = bound as DurableObjectNamespaceLike;
    this.shards = shards;
  }

  /** Runs `work` as it is: a Durable Object lease is not scoped to a transaction. */
  within<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }

  /** Implements `LockDriver.tryAcquire`, documented there; all keys or none, across shards. */
  async tryAcquire(
    keys: readonly string[],
    owner: string,
    ttl: Duration,
  ): Promise<LockLease | undefined> {
    const groups = this.groupsOf(keys);
    if (groups.length === 0) return undefined;
    const ttlMs = millisecondsOf(ttl);
    const nonce = crypto.randomUUID();
    // Every shard an acquire was sent to, the one in flight included: a request whose answer is lost may still have
    // taken its keys, and `abort` matches by nonce, so rolling back a shard that took nothing is harmless.
    const sent: ShardKeys[] = [];
    try {
      const [only] = groups;
      if (groups.length === 1 && only !== undefined) {
        sent.push(only);
        const reply = await callLockObject(this.namespace, only.shard, {
          op: "acquire",
          keys: [...only.keys],
          owner,
          nonce,
          ttlMs,
          commit: true,
        });
        return reply.ok && reply.token !== undefined
          ? { keys: [...keys], owner, token: reply.token }
          : undefined;
      }
      let token = 0;
      for (const group of groups) {
        sent.push(group);
        // oxlint-disable-next-line no-await-in-loop -- shards are taken in ascending order, one after the other, so two contenders meet at the first shard
        const reply = await callLockObject(this.namespace, group.shard, {
          op: "acquire",
          keys: [...group.keys],
          owner,
          nonce,
          ttlMs,
          commit: false,
        });
        if (!reply.ok || reply.token === undefined) {
          // A refusing shard took nothing, so only the shards before it are given back (all of them on a grant that
          // came back with no token, which a protocol mismatch could cause).
          await this.abort(reply.ok ? sent : sent.slice(0, -1), owner, nonce);
          return undefined;
        }
        token = Math.max(token, reply.token);
      }
      const commits = await Promise.all(
        groups.map((group) =>
          callLockObject(this.namespace, group.shard, {
            op: "commit",
            keys: [...group.keys],
            owner,
            nonce,
            token,
          }),
        ),
      );
      if (commits.some((reply) => !reply.ok)) {
        // A key lapsed between its acquire and the commit (a ttl shorter than the round trips): give back every key.
        await this.abort(groups, owner, nonce);
        return undefined;
      }
      return { keys: [...keys], owner, token };
    } catch (error) {
      // The rollback is best effort: a shard it cannot reach lets its keys lapse after the ttl.
      await this.abort(sent, owner, nonce).catch(() => undefined);
      throw error;
    }
  }

  /** Implements `LockDriver.renew`, documented there; `true` only when every shard renewed. */
  async renew(lease: LockLease, ttl: Duration): Promise<boolean> {
    const ttlMs = millisecondsOf(ttl);
    const replies = await Promise.all(
      this.groupsOf(lease.keys).map((group) =>
        callLockObject(this.namespace, group.shard, {
          op: "renew",
          keys: [...group.keys],
          owner: lease.owner,
          token: lease.token,
          ttlMs,
        }),
      ),
    );
    return replies.length > 0 && replies.every((reply) => reply.ok);
  }

  /** Implements `LockDriver.release`, documented there; frees only the keys this lease still holds. */
  async release(lease: LockLease): Promise<void> {
    await Promise.all(
      this.groupsOf(lease.keys).map((group) =>
        callLockObject(this.namespace, group.shard, {
          op: "release",
          keys: [...group.keys],
          owner: lease.owner,
          token: lease.token,
        }),
      ),
    );
  }

  /** The keys grouped by shard, shards ascending, each key once. */
  private groupsOf(keys: readonly string[]): readonly ShardKeys[] {
    const byShard = new Map<number, string[]>();
    for (const key of new Set(keys)) {
      const shard = shardOf(key, this.shards);
      const group = byShard.get(shard) ?? [];
      group.push(key);
      byShard.set(shard, group);
    }
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    const shards = [...byShard.keys()].sort((left, right) => left - right);
    return shards.map((shard) => ({ shard, keys: byShard.get(shard) ?? [] }));
  }

  /** Drops what attempt `nonce` took in each of `taken`. */
  private async abort(taken: readonly ShardKeys[], owner: string, nonce: string): Promise<void> {
    await Promise.all(
      taken.map((group) =>
        callLockObject(this.namespace, group.shard, {
          op: "abort",
          keys: [...group.keys],
          owner,
          nonce,
        }),
      ),
    );
  }
}

/**
 * `ttl` in whole milliseconds, at least one.
 *
 * @throws RangeError when `ttl` is not longer than zero.
 */
function millisecondsOf(ttl: Duration): number {
  const milliseconds = Duration.toMilliseconds(ttl);
  if (!(milliseconds > 0)) throw new RangeError(`A lock's ttl is longer than zero, not ${ttl}`);
  return Math.max(1, Math.ceil(milliseconds));
}
