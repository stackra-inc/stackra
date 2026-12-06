/**
 * Stackra file contract:
 * Purpose: unit tests of `LockObject`: it answers only POST with a lock request (405 and 400 otherwise, naming fields
 *          and never echoing values); `acquire` takes every key or none and gives a token from a shard-wide counter
 *          that only grows; a provisional acquire waits for `commit` and `abort` drops only its own keys; `renew` and
 *          `release` act by owner and token only; holds lapse on the object's clock; the alarm sweeps lapsed holds
 *          and is set no later than the earliest lapse.
 * Boundary: test only; the object runs over the in-memory object state of the fixture, with its clock moved by a
 *           subclass, so no workerd runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5); ADR 0149 (decisions 2 and 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { memoryObjectState } from "#worker/__tests__/fixtures/durable-objects.fixture";
import type { MemoryObjectState } from "#worker/__tests__/fixtures/durable-objects.fixture";
import { LockObject } from "#worker/objects/lock.object";
import type { LockObjectReply } from "#worker/types/lock-object-reply.type";
import type { LockObjectRequest } from "#worker/types/lock-object-request.type";

/** A lock object whose clock the test moves. */
class ClockedLockObject extends LockObject {
  time = 1_000_000;

  protected override now(): number {
    return this.time;
  }
}

/** A fresh object over empty storage. */
function setup(): { object: ClockedLockObject; state: MemoryObjectState } {
  const state = memoryObjectState();
  return { object: new ClockedLockObject(state, {}), state };
}

/** Sends `body` to `object` as a POST and reads the answer. */
async function send(object: LockObject, body: LockObjectRequest): Promise<LockObjectReply> {
  const response = await object.fetch(
    new Request("https://lock-object.test/", { method: "POST", body: JSON.stringify(body) }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as LockObjectReply;
}

/** An acquire request of `keys` for `owner`. */
const acquire = (
  keys: string[],
  owner: string,
  options: { nonce?: string; ttlMs?: number; commit?: boolean } = {},
): LockObjectRequest => ({
  op: "acquire",
  keys,
  owner,
  nonce: options.nonce ?? `${owner}-nonce`,
  ttlMs: options.ttlMs ?? 10_000,
  commit: options.commit ?? true,
});

/** A renew request of key "a" for `owner` with `token`, for 500 ms. */
const renew = (owner: string, token: number): LockObjectRequest => ({
  op: "renew",
  keys: ["a"],
  owner,
  token,
  ttlMs: 500,
});

describe(LockObject, () => {
  it("answers 405 to a method other than POST", async () => {
    const { object } = setup();
    const response = await object.fetch(new Request("https://lock-object.test/"));
    expect(response.status).toBe(405);
  });

  it("answers 400 to a body that is not JSON or not a lock request, naming fields and no values", async () => {
    const { object } = setup();
    const notJson = await object.fetch(
      new Request("https://lock-object.test/", { method: "POST", body: "{" }),
    );
    expect(notJson.status).toBe(400);
    const bad = await object.fetch(
      new Request("https://lock-object.test/", {
        method: "POST",
        body: JSON.stringify({ op: "acquire", keys: [], owner: "secret-owner-id", nonce: "n" }),
      }),
    );
    expect(bad.status).toBe(400);
    const { error } = (await bad.json()) as { error: string };
    expect(error).toContain("keys");
    expect(error).toContain("ttlMs");
    expect(error).not.toContain("secret-owner-id");
  });

  it("takes every key or none, and gives tokens that only grow", async () => {
    const { object } = setup();
    const first = await send(object, acquire(["a", "b"], "owner-a"));
    expect(first).toEqual({ ok: true, token: 1 });
    await expect(send(object, acquire(["b", "c"], "owner-b"))).resolves.toEqual({ ok: false });
    // "c" was not taken by the refused attempt
    const third = await send(object, acquire(["c"], "owner-c"));
    expect(third).toEqual({ ok: true, token: 2 });
    await send(object, { op: "release", keys: ["a", "b"], owner: "owner-a", token: 1 });
    await expect(send(object, acquire(["a"], "owner-b"))).resolves.toEqual({ ok: true, token: 3 });
  });

  it("keeps a released key out of storage, leaving only the counter", async () => {
    const { object, state } = setup();
    await send(object, acquire(["a"], "owner-a"));
    await send(object, { op: "release", keys: ["a"], owner: "owner-a", token: 1 });
    expect([...state.values.keys()]).toEqual(["counter"]);
  });

  it("lets a hold lapse after its ttl on the object's clock", async () => {
    const { object } = setup();
    await send(object, acquire(["a"], "owner-a", { ttlMs: 500 }));
    object.time += 499;
    await expect(send(object, acquire(["a"], "owner-b"))).resolves.toEqual({ ok: false });
    object.time += 1;
    await expect(send(object, acquire(["a"], "owner-b"))).resolves.toEqual({ ok: true, token: 2 });
  });

  it("renews and releases only by owner and token", async () => {
    const { object } = setup();
    await send(object, acquire(["a"], "owner-a", { ttlMs: 500 }));
    await expect(send(object, renew("owner-b", 1))).resolves.toEqual({ ok: false });
    await expect(send(object, renew("owner-a", 2))).resolves.toEqual({ ok: false });
    object.time += 400;
    await expect(send(object, renew("owner-a", 1))).resolves.toEqual({ ok: true });
    object.time += 400;
    // renewed at +400 for 500 ms, so still held at +800
    await expect(send(object, acquire(["a"], "owner-b"))).resolves.toEqual({ ok: false });
    await send(object, { op: "release", keys: ["a"], owner: "owner-b", token: 1 });
    await expect(send(object, acquire(["a"], "owner-b"))).resolves.toEqual({ ok: false });
    object.time += 200;
    // lapsed now: a renewal comes too late, and a later holder is never freed by the stale lease
    await expect(send(object, renew("owner-a", 1))).resolves.toEqual({ ok: false });
    await expect(send(object, acquire(["a"], "owner-b"))).resolves.toEqual({ ok: true, token: 2 });
    await send(object, { op: "release", keys: ["a"], owner: "owner-a", token: 1 });
    await expect(send(object, acquire(["a"], "owner-c"))).resolves.toEqual({ ok: false });
  });

  it("holds a provisional acquire until its commit moves the counter to the final token", async () => {
    const { object } = setup();
    const provisional = await send(
      object,
      acquire(["a"], "owner-a", { commit: false, nonce: "n1" }),
    );
    expect(provisional).toEqual({ ok: true, token: 1 });
    await expect(send(object, acquire(["a"], "owner-b"))).resolves.toEqual({ ok: false });
    await expect(
      send(object, { op: "commit", keys: ["a"], owner: "owner-a", nonce: "other", token: 9 }),
    ).resolves.toEqual({ ok: false });
    await expect(
      send(object, { op: "commit", keys: ["a"], owner: "owner-a", nonce: "n1", token: 9 }),
    ).resolves.toEqual({ ok: true });
    await expect(
      send(object, { op: "renew", keys: ["a"], owner: "owner-a", token: 9, ttlMs: 100 }),
    ).resolves.toEqual({ ok: true });
    await send(object, { op: "release", keys: ["a"], owner: "owner-a", token: 9 });
    await expect(send(object, acquire(["b"], "owner-b"))).resolves.toEqual({ ok: true, token: 10 });
  });

  it("refuses a commit once a provisional hold lapsed", async () => {
    const { object } = setup();
    await send(object, acquire(["a"], "owner-a", { commit: false, nonce: "n1", ttlMs: 100 }));
    object.time += 100;
    await expect(
      send(object, { op: "commit", keys: ["a"], owner: "owner-a", nonce: "n1", token: 4 }),
    ).resolves.toEqual({ ok: false });
  });

  it("aborts only the keys its own attempt took", async () => {
    const { object } = setup();
    await send(object, acquire(["a"], "owner-a", { commit: false, nonce: "n1" }));
    await send(object, acquire(["b"], "owner-a", { nonce: "n2" }));
    await send(object, { op: "abort", keys: ["a", "b"], owner: "owner-a", nonce: "n1" });
    await expect(send(object, acquire(["a"], "owner-b"))).resolves.toMatchObject({ ok: true });
    await expect(send(object, acquire(["b"], "owner-b"))).resolves.toEqual({ ok: false });
  });

  it("sets the alarm no later than the earliest lapse and sweeps lapsed holds on it", async () => {
    const { object, state } = setup();
    await send(object, acquire(["a"], "owner-a", { ttlMs: 1000 }));
    expect(state.alarm.at).toBe(1_001_000);
    await send(object, acquire(["b"], "owner-b", { ttlMs: 300 }));
    expect(state.alarm.at).toBe(1_000_300);
    await send(object, acquire(["c"], "owner-c", { ttlMs: 5000 }));
    expect(state.alarm.at).toBe(1_000_300);
    object.time += 300;
    await object.alarm();
    expect(state.values.has("hold:b")).toBe(false);
    expect(state.values.has("hold:a")).toBe(true);
    expect(state.alarm.at).toBe(1_001_000);
    object.time += 10_000;
    await object.alarm();
    expect([...state.values.keys()]).toEqual(["counter"]);
  });

  it("serialises concurrent acquires of one key: exactly one wins", async () => {
    const { object } = setup();
    const replies = await Promise.all(
      Array.from({ length: 20 }, (_, index) => send(object, acquire(["hot"], `owner-${index}`))),
    );
    expect(replies.filter((reply) => reply.ok)).toHaveLength(1);
  });
});
