/**
 * Stackra file contract:
 * Purpose: unit tests of `callLockObject`: it posts the request as JSON to the object of the shard's name and reads a
 *          lock reply back, and it throws, naming the shard and the status, on any answer that is not a 200 lock reply,
 *          so a fault is never read as "busy".
 * Boundary: test only; a stub namespace records the object name and answers fixed responses.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5).
 */
import { describe, expect, it } from "@stackra/testing";

import { callLockObject } from "#worker/functions/call-lock-object.function";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";
import type { LockObjectRequest } from "#worker/types/lock-object-request.type";

/** A namespace whose every object answers `response`, recording each name and body. */
function answering(response: () => Response): {
  namespace: DurableObjectNamespaceLike;
  seen: { name: string; body: unknown }[];
} {
  const seen: { name: string; body: unknown }[] = [];
  return {
    seen,
    namespace: {
      idFromName: (name) => name,
      get: (id) => ({
        fetch: async (request) => {
          seen.push({ name: String(id), body: await request.json() });
          return response();
        },
      }),
    },
  };
}

/** A release request, typed as the object reads it (its `keys` a plain array, as the schema parses them). */
const RELEASE: LockObjectRequest = { op: "release", keys: ["a"], owner: "owner-a", token: 3 };

describe(callLockObject, () => {
  it("posts the request to the shard's object and reads the reply", async () => {
    const { namespace, seen } = answering(() => Response.json({ ok: true, token: 4 }));
    await expect(callLockObject(namespace, 5, RELEASE)).resolves.toEqual({ ok: true, token: 4 });
    expect(seen).toEqual([{ name: "shard-5", body: RELEASE }]);
  });

  it("throws on a status other than 200, naming the shard, the status and the object's text", async () => {
    const { namespace } = answering(() =>
      Response.json({ error: "Not a lock request: keys" }, { status: 400 }),
    );
    await expect(callLockObject(namespace, 2, RELEASE)).rejects.toThrow(
      /shard-2 answered 400 to release: .*Not a lock request/,
    );
  });

  it("throws on a 200 that is not a lock reply", async () => {
    const { namespace } = answering(() => new Response("ok"));
    await expect(callLockObject(namespace, 0, RELEASE)).rejects.toThrow(/no lock reply/);
    const wrong = answering(() => Response.json({ ok: "yes" }));
    await expect(callLockObject(wrong.namespace, 0, RELEASE)).rejects.toThrow(/no lock reply/);
  });
});
