/**
 * Stackra file contract:
 * Purpose: unit tests of `CacheObject`: it answers only POST with a cache request (405 and 400 otherwise, naming fields
 *          and never echoing a key or a value); `get` reads a live entry and nothing after it died; `put` replaces;
 *          `add` stores only over nothing (or a dead entry), atomically under concurrent calls; `forget` drops keys;
 *          `keys` lists live keys under a prefix; `tag` keeps the later lifetime, `tagged` lists live members and
 *          `forgetTag` drops a whole set past one delete batch; listings run past one page; the alarm is set no later
 *          than the first death (but never closer than a minute away) and sweeps dead records page by page.
 * Boundary: test only; the object runs over the in-memory object state of the fixture, with its clock moved by a
 *           subclass, so no workerd runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5); ADR 0150 (decisions 1, 2 and 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { memoryObjectState } from "#worker/__tests__/fixtures/durable-objects.fixture";
import type { MemoryObjectState } from "#worker/__tests__/fixtures/durable-objects.fixture";
import { CacheObject } from "#worker/objects/cache.object";
import type { CacheObjectReply } from "#worker/types/cache-object-reply.type";
import type { CacheObjectRequest } from "#worker/types/cache-object-request.type";

/** A cache object whose clock the test moves. */
class ClockedCacheObject extends CacheObject {
  time = 5_000_000;

  protected override now(): number {
    return this.time;
  }
}

/** A fresh object over empty storage. */
function setup(): { object: ClockedCacheObject; state: MemoryObjectState } {
  const state = memoryObjectState();
  return { object: new ClockedCacheObject(state, {}), state };
}

/** Sends `body` to `object` as a POST and reads the answer. */
async function send(object: CacheObject, body: CacheObjectRequest): Promise<CacheObjectReply> {
  const response = await object.fetch(
    new Request("https://cache-object.test/", { method: "POST", body: JSON.stringify(body) }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as CacheObjectReply;
}

describe(CacheObject, () => {
  it("answers 405 to a method other than POST and 400 to a body that is not a cache request", async () => {
    const { object } = setup();
    expect((await object.fetch(new Request("https://cache-object.test/"))).status).toBe(405);
    const notJson = await object.fetch(
      new Request("https://cache-object.test/", { method: "POST", body: "nope" }),
    );
    expect(notJson.status).toBe(400);
    const bad = await object.fetch(
      new Request("https://cache-object.test/", {
        method: "POST",
        body: JSON.stringify({ op: "put", key: "/Secret:card-4242", ttlMs: 0 }),
      }),
    );
    expect(bad.status).toBe(400);
    const { error } = (await bad.json()) as { error: string };
    expect(error).toContain("text");
    expect(error).toContain("ttlMs");
    expect(error).not.toContain("card-4242");
  });

  it("reads a live entry, nothing after it died, and replaces on put", async () => {
    const { object } = setup();
    await expect(send(object, { op: "get", key: "/Item:1" })).resolves.toEqual({ text: null });
    await send(object, { op: "put", key: "/Item:1", text: "one", ttlMs: 1000 });
    await expect(send(object, { op: "get", key: "/Item:1" })).resolves.toEqual({ text: "one" });
    await send(object, { op: "put", key: "/Item:1", text: "two", ttlMs: 1000 });
    await expect(send(object, { op: "get", key: "/Item:1" })).resolves.toEqual({ text: "two" });
    object.time += 1000;
    await expect(send(object, { op: "get", key: "/Item:1" })).resolves.toEqual({ text: null });
  });

  it("adds only over nothing or a dead entry", async () => {
    const { object } = setup();
    await expect(
      send(object, { op: "add", key: "/Nonce:1", text: "a", ttlMs: 500 }),
    ).resolves.toEqual({ added: true });
    await expect(
      send(object, { op: "add", key: "/Nonce:1", text: "b", ttlMs: 500 }),
    ).resolves.toEqual({ added: false });
    await expect(send(object, { op: "get", key: "/Nonce:1" })).resolves.toEqual({ text: "a" });
    object.time += 500;
    await expect(
      send(object, { op: "add", key: "/Nonce:1", text: "c", ttlMs: 500 }),
    ).resolves.toEqual({ added: true });
  });

  it("lets exactly one of many concurrent adds of a key store", async () => {
    const { object } = setup();
    const replies = await Promise.all(
      Array.from({ length: 12 }, (_, index) =>
        send(object, { op: "add", key: "/Nonce:race", text: String(index), ttlMs: 10_000 }),
      ),
    );
    expect(replies.filter((reply) => reply.added === true)).toHaveLength(1);
  });

  it("forgets keys and lists the live keys under a prefix", async () => {
    const { object } = setup();
    await send(object, { op: "put", key: "s/Item:1", text: "x", ttlMs: 1000 });
    await send(object, { op: "put", key: "s/Item:1:en", text: "x", ttlMs: 1000 });
    await send(object, { op: "put", key: "s/Item:2", text: "x", ttlMs: 10 });
    await send(object, { op: "put", key: "t/Item:1", text: "x", ttlMs: 1000 });
    object.time += 10;
    await expect(send(object, { op: "keys", prefix: "s/Item" })).resolves.toEqual({
      keys: ["s/Item:1", "s/Item:1:en"],
    });
    await send(object, { op: "forget", keys: ["s/Item:1", "s/Item:9"] });
    await expect(send(object, { op: "keys", prefix: "s/" })).resolves.toEqual({
      keys: ["s/Item:1:en"],
    });
  });

  it("keeps a set member for its longest lifetime and forgets a set past one delete batch", async () => {
    const { object, state } = setup();
    await send(object, { op: "tag", set: "t/s/Tag:red", member: "s/Item:1", ttlMs: 1000 });
    await send(object, { op: "tag", set: "t/s/Tag:red", member: "s/Item:1", ttlMs: 100 });
    object.time += 500;
    await expect(send(object, { op: "tagged", set: "t/s/Tag:red" })).resolves.toEqual({
      members: ["s/Item:1"],
    });
    await Promise.all(
      Array.from({ length: 300 }, (_, index) =>
        send(object, { op: "tag", set: "t/s/Tag:big", member: `s/Item:${index}`, ttlMs: 10_000 }),
      ),
    );
    await send(object, { op: "forgetTag", set: "t/s/Tag:big" });
    await expect(send(object, { op: "tagged", set: "t/s/Tag:big" })).resolves.toEqual({
      members: [],
    });
    expect([...state.values.keys()].filter((key) => key.includes("Tag%3Abig"))).toEqual([]);
    await expect(send(object, { op: "tagged", set: "t/s/Tag:red" })).resolves.toEqual({
      members: ["s/Item:1"],
    });
  });

  it("lists the live keys of a prefix past one page", async () => {
    const { object } = setup();
    await Promise.all(
      Array.from({ length: 300 }, (_, index) =>
        send(object, {
          op: "put",
          key: `s/Item:${String(index).padStart(3, "0")}`,
          text: "x",
          ttlMs: 1000,
        }),
      ),
    );
    const { keys } = await send(object, { op: "keys", prefix: "s/Item:" });
    expect(keys).toHaveLength(300);
    expect(keys?.[0]).toBe("s/Item:000");
    expect(keys?.at(-1)).toBe("s/Item:299");
  });

  it("sets the alarm no later than the first death and sweeps dead records across pages", async () => {
    const { object, state } = setup();
    await send(object, { op: "put", key: "/Item:long", text: "x", ttlMs: 100_000 });
    expect(state.alarm.at).toBe(5_100_000);
    await Promise.all(
      Array.from({ length: 700 }, (_, index) =>
        send(object, { op: "put", key: `/Item:short-${index}`, text: "x", ttlMs: 1000 }),
      ),
    );
    await send(object, { op: "tag", set: "t/Tag:a", member: "/Item:short-1", ttlMs: 1000 });
    // pulled in for the short records, but never closer than a minute from now
    expect(state.alarm.at).toBe(5_060_000);
    object.time += 1000;
    await object.alarm();
    expect([...state.values.keys()]).toEqual(["e:/Item:long"]);
    expect(state.alarm.at).toBe(5_100_000);
  });
});
