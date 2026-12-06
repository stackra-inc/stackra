/**
 * Stackra file contract:
 * Purpose: `callCacheObject(namespace, shard, request)`, one request to the `CacheObject` of shard `shard`: the stub of
 *          the object named `shard-<n>`, a JSON POST, and the reply read back as a `CacheObjectReply`.
 * Boundary: internal to the `./worker` entry. The URL host is a fixed placeholder: a Durable Object stub routes by
 *           object, not by URL. Any answer that is not a 200 with a JSON object body throws an `Error` naming the shard,
 *           the request and the status, with the object's own error text (never a cached value: the object echoes
 *           none), so `storedCache` rejects the call instead of reading a fault as a miss. Nothing is retried here.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decision 1: a store failure rejects the call).
 */
import { shardName } from "#worker/functions/shard-name.function";
import type { CacheObjectReply } from "#worker/types/cache-object-reply.type";
import type { CacheObjectRequest } from "#worker/types/cache-object-request.type";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";

/** The placeholder origin every request to a cache object is sent to. */
const CACHE_OBJECT_URL = "https://cache-object.stackra.internal/";

/**
 * Sends `request` to shard `shard` and reads the reply.
 *
 * @throws Error when the object answers anything but a 200 with a JSON object.
 * @example
 * const { text } = await callCacheObject(namespace, 3, { op: "get", key });
 */
export async function callCacheObject(
  namespace: DurableObjectNamespaceLike,
  shard: number,
  request: CacheObjectRequest,
): Promise<CacheObjectReply> {
  const stub = namespace.get(namespace.idFromName(shardName(shard)));
  const response = await stub.fetch(
    new Request(CACHE_OBJECT_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    }),
  );
  const text = await response.text();
  if (response.status !== 200)
    throw new Error(
      `CacheObject ${shardName(shard)} answered ${response.status} to ${request.op}: ${text.slice(0, 200)}`,
    );
  let reply: unknown;
  try {
    reply = JSON.parse(text);
  } catch {
    reply = undefined;
  }
  if (typeof reply !== "object" || reply === null || Array.isArray(reply))
    throw new Error(`CacheObject ${shardName(shard)} answered ${request.op} with no cache reply`);
  return reply as CacheObjectReply;
}
