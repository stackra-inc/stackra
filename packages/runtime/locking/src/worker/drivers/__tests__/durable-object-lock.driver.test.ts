/**
 * Stackra file contract:
 * Purpose: unit tests of `DurableObjectLockDriver`: it is a `LockDriver`, finds its namespace by the configured binding
 *          and refuses to start without one; it passes the shared conformance suite with one shard and with many;
 *          a key set across shards is taken all or none and rolled back when a shard refuses or a request fails,
 *          including a request whose answer was lost after the object granted it;
 *          tokens of a lease across shards are larger than every earlier token of each key; two driver instances
 *          over one namespace (two isolates) never hold a key at once and their tokens only grow; and it runs under
 *          the `Locks` service.
 * Boundary: test only; the binding lookup (`cloudflare:workers`) is mocked with an in-memory namespace of real
 *           `LockObject`s over Map-backed state, whose clock is the test's (fake `Date`), so no workerd runs. The
 *           workerd run of the same objects is the `worker` tier's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5; conformance plan); ADR 0149 (decisions 1 to 3).
 */
import { buildConfig } from "@stackra/config";
import { Clock, Duration } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { LockingConfig } from "#config/locking.config";
import { LockDriver } from "#contracts/ports/lock-driver.port";
import { Locks } from "#core/services/locks.service";
import { runLockConformance } from "#testing/functions/run-lock-conformance.function";
import { memoryNamespace } from "#worker/__tests__/fixtures/durable-objects.fixture";
import type { MemoryNamespace } from "#worker/__tests__/fixtures/durable-objects.fixture";
import { DurableObjectLockDriver } from "#worker/drivers/durable-object-lock.driver";
import { shardName } from "#worker/functions/shard-name.function";
import { shardOf } from "#worker/functions/shard-of.function";
import { LockObject } from "#worker/objects/lock.object";

/** The Worker's bindings, which a test fills with a namespace of lock objects. */
const worker = vi.hoisted(() => ({ bindings: {} as Record<string, unknown> }));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

const TTL = Duration.minutes(1);

/** A fresh namespace of lock objects bound as `binding`. */
function bind(binding = "LOCKS"): MemoryNamespace<LockObject> {
  const namespace = memoryNamespace((state) => new LockObject(state, {}));
  worker.bindings = { [binding]: namespace };
  return namespace;
}

/** A driver over the bound namespace with `shards` shards. */
function driver(shards = 16, binding = "LOCKS"): DurableObjectLockDriver {
  return new DurableObjectLockDriver(
    buildConfig(LockingConfig, {
      values: { driver: "durable_object", durableObject: { binding, shards } },
    }),
  );
}

/** Two keys that `shardOf` puts in different shards of `shards`, the lower shard's first. */
function keysInTwoShards(shards: number): [string, string] {
  const first = "spread:0";
  for (let index = 1; index < 1000; index += 1) {
    const other = `spread:${index}`;
    if (shardOf(other, shards) !== shardOf(first, shards))
      return shardOf(first, shards) < shardOf(other, shards) ? [first, other] : [other, first];
  }
  throw new Error("no two shards found");
}

describe(DurableObjectLockDriver, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is a LockDriver", () => {
    bind();
    expect(driver()).toBeInstanceOf(LockDriver);
  });

  it("refuses to start when the Worker has no namespace under the binding name", () => {
    bind("LOCKS");
    expect(() => driver(16, "MISSING_LOCKS")).toThrow(TypeError);
    expect(() => driver(16, "MISSING_LOCKS")).toThrow(/MISSING_LOCKS/);
  });

  it.each([1, 4, 16])("passes the lock conformance suite with %i shards", async (shards) => {
    bind();
    const results = await runLockConformance(() => driver(shards), {
      elapse: async (milliseconds) => {
        vi.setSystemTime(Date.now() + milliseconds);
      },
    });
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
    expect(results).toHaveLength(6);
  });

  it("sends a key to the object of its shard", async () => {
    const namespace = bind();
    const lease = await driver(8).tryAcquire(["job:1"], "owner-a", TTL);
    expect(lease).toEqual({ keys: ["job:1"], owner: "owner-a", token: 1 });
    expect([...namespace.objects.keys()]).toEqual([shardName(shardOf("job:1", 8))]);
  });

  it("takes keys across shards all or none, rolling back the shards it took", async () => {
    const namespace = bind();
    const [low, high] = keysInTwoShards(4);
    const blocker = await driver(4).tryAcquire([high], "owner-a", TTL);
    expect(blocker).toBeDefined();
    await expect(driver(4).tryAcquire([low, high], "owner-b", TTL)).resolves.toBeUndefined();
    // the low shard's provisional hold was rolled back, so a third owner takes it
    await expect(driver(4).tryAcquire([low], "owner-c", TTL)).resolves.toBeDefined();
    expect(namespace.states.get(shardName(shardOf(high, 4)))?.values.has(`hold:${high}`)).toBe(
      true,
    );
  });

  it("rolls back and rejects when a shard cannot be reached", async () => {
    const namespace = bind();
    const [low, high] = keysInTwoShards(4);
    namespace.failNext(shardName(shardOf(high, 4)));
    await expect(driver(4).tryAcquire([low, high], "owner-a", TTL)).rejects.toThrow(
      /Network connection lost/,
    );
    await expect(driver(4).tryAcquire([low], "owner-b", TTL)).resolves.toBeDefined();
  });

  it.each([
    ["inside one shard", 1, 1],
    ["across shards, on the second shard", 4, 2],
  ])(
    "rolls back a hold whose answer was lost %s, and rejects",
    async (_where, shards, lostCall) => {
      const namespace = bind();
      // A namespace whose stub delivers request `lostCall` to the object and then loses the answer.
      let calls = 0;
      worker.bindings = {
        LOCKS: {
          idFromName: namespace.idFromName,
          get: (id: unknown) => {
            const stub = namespace.get(id);
            return {
              fetch: async (request: Request) => {
                calls += 1;
                const response = await stub.fetch(request);
                if (calls === lostCall)
                  throw new TypeError("Network connection lost after the answer");
                return response;
              },
            };
          },
        },
      };
      const keys = shards === 1 ? ["lost:a"] : keysInTwoShards(shards);
      await expect(driver(shards).tryAcquire(keys, "owner-a", TTL)).rejects.toThrow(
        /Network connection lost after the answer/,
      );
      // every key the lost attempt took was given back, so another owner takes the whole set at once
      await expect(driver(shards).tryAcquire(keys, "owner-b", TTL)).resolves.toBeDefined();
    },
  );

  it("gives a lease across shards a token larger than every earlier token of each key", async () => {
    bind();
    const [low, high] = keysInTwoShards(4);
    const locks = driver(4);
    // move the high shard's counter ahead of the low shard's
    for (let index = 0; index < 5; index += 1) {
      const lease = await locks.tryAcquire([high], "owner-a", TTL);
      if (lease !== undefined) await locks.release(lease);
    }
    const both = await locks.tryAcquire([low, high], "owner-b", TTL);
    expect(both?.token).toBe(6);
    if (both !== undefined) await locks.release(both);
    // the low shard's counter moved to the committed token, so its next lease is larger still
    await expect(locks.tryAcquire([low], "owner-c", TTL)).resolves.toMatchObject({ token: 7 });
  });

  it("renews only while every shard still holds the lease, and releases only its own keys", async () => {
    bind();
    const [low, high] = keysInTwoShards(4);
    const locks = driver(4);
    const lease = await locks.tryAcquire([low, high], "owner-a", Duration.seconds(1));
    if (lease === undefined) throw new Error("not acquired");
    await expect(locks.renew(lease, Duration.seconds(1))).resolves.toBe(true);
    vi.setSystemTime(Date.now() + 1500);
    await expect(locks.renew(lease, TTL)).resolves.toBe(false);
    const next = await locks.tryAcquire([high], "owner-b", TTL);
    expect(next).toBeDefined();
    await locks.release(lease);
    await expect(locks.tryAcquire([high], "owner-c", TTL)).resolves.toBeUndefined();
  });

  it("never lets two isolates hold one key at once, and each key's tokens only grow", async () => {
    bind();
    const isolates = [driver(4), driver(4)] as const;
    const keys = ["hot:a", "hot:b", "hot:c"];
    /** How many leases hold each key right now, and the last token each key was leased with. */
    const holders = new Map<string, number>();
    const lastToken = new Map<string, number>();
    const problems: string[] = [];
    const attempt = async (locks: DurableObjectLockDriver, index: number): Promise<boolean> => {
      // every other attempt takes all three keys (across shards), the rest one key each
      const set = index % 2 === 0 ? keys : [keys[index % keys.length] ?? "hot:a"];
      const lease = await locks.tryAcquire(set, `owner-${index}`, TTL);
      if (lease === undefined) return false;
      for (const key of set) {
        const count = (holders.get(key) ?? 0) + 1;
        holders.set(key, count);
        if (count > 1) problems.push(`${key} held twice at attempt ${index}`);
        if (lease.token <= (lastToken.get(key) ?? 0))
          problems.push(`${key} token ${lease.token} did not grow at attempt ${index}`);
        lastToken.set(key, lease.token);
      }
      // hold across a real turn of the event loop, so other attempts run meanwhile
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
      for (const key of set) holders.set(key, (holders.get(key) ?? 1) - 1);
      await locks.release(lease);
      return true;
    };
    let granted = 0;
    for (let round = 0; round < 25; round += 1) {
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          attempt(isolates[index % 2 === 0 ? 0 : 1], round * 8 + index),
        ),
      );
      granted += results.filter(Boolean).length;
    }
    expect(problems).toEqual([]);
    expect(granted).toBeGreaterThanOrEqual(25);
  });

  it("runs work under the Locks service, one runner at a time", async () => {
    bind();
    const clock = new (class extends Clock {
      now(): Date {
        return new Date();
      }
    })();
    const [first, second] = [new Locks(driver(4), clock), new Locks(driver(4), clock)];
    const order: string[] = [];
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const running = first.tryWith("report:daily", TTL, async (lease) => {
      order.push(`first:${lease.token}`);
      await gate;
    });
    await vi.waitFor(() => {
      expect(order).toHaveLength(1);
    });
    await expect(second.tryWith("report:daily", TTL, async () => undefined)).resolves.toBe(false);
    release?.();
    await expect(running).resolves.toBe(true);
    await expect(
      second.tryWith("report:daily", TTL, async (lease) => {
        order.push(`second:${lease.token}`);
      }),
    ).resolves.toBe(true);
    expect(order).toEqual(["first:1", "second:2"]);
  });
});
