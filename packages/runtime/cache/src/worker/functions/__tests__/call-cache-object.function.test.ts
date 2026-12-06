/**
 * Stackra file contract:
 * Purpose: unit tests of `callCacheObject`: it posts the request as JSON to the object of the shard's name and reads the
 *          reply back, and throws, naming the shard and the status, on any answer that is not a 200 JSON object, so a
 *          fault rejects the cache call instead of reading as a miss.
 * Boundary: test only; a stub namespace records the object name and answers fixed responses.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5); ADR 0150 (decision 1).
 */
import { describe, expect, it } from "@stackra/testing";

import { callCacheObject } from "#worker/functions/call-cache-object.function";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";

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

describe(callCacheObject, () => {
  it("posts the request to the shard's object and reads the reply", async () => {
    const { namespace, seen } = answering(() => Response.json({ text: "{}" }));
    await expect(callCacheObject(namespace, 3, { op: "get", key: "/Item:1" })).resolves.toEqual({
      text: "{}",
    });
    expect(seen).toEqual([{ name: "shard-3", body: { op: "get", key: "/Item:1" } }]);
  });

  it("throws on a status other than 200, naming the shard, the request and the status", async () => {
    const { namespace } = answering(() =>
      Response.json({ error: "Not a cache request: key" }, { status: 400 }),
    );
    await expect(callCacheObject(namespace, 1, { op: "get", key: "/Item:1" })).rejects.toThrow(
      /shard-1 answered 400 to get: .*Not a cache request/,
    );
  });

  it("throws on a 200 that is not a JSON object", async () => {
    const { namespace } = answering(() => new Response("[1]"));
    await expect(callCacheObject(namespace, 0, { op: "tagged", set: "t" })).rejects.toThrow(
      /no cache reply/,
    );
    const text = answering(() => new Response("not json"));
    await expect(callCacheObject(text.namespace, 0, { op: "tagged", set: "t" })).rejects.toThrow(
      /no cache reply/,
    );
  });
});
