/**
 * Stackra file contract:
 * Purpose: `callLockObject(namespace, shard, request)`, one request to the `LockObject` of shard `shard`: the stub of
 *          the object named `shard-<n>`, a JSON POST, and the reply read back as a `LockObjectReply`.
 * Boundary: internal to the `./worker` entry. The URL host is a fixed placeholder: a Durable Object stub routes by
 *           object, not by URL. Any answer that is not a 200 with a `{ ok: boolean }` body throws an `Error` naming
 *           the shard and the status, with the object's own error text, so a transport fault or a protocol mismatch
 *           between two deployed versions is never read as "busy". Nothing is retried here: `Locks` owns waiting.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import { shardName } from "#worker/functions/shard-name.function";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";
import type { LockObjectReply } from "#worker/types/lock-object-reply.type";
import type { LockObjectRequest } from "#worker/types/lock-object-request.type";

/** The placeholder origin every request to a lock object is sent to. */
const LOCK_OBJECT_URL = "https://lock-object.stackra.internal/";

/**
 * Sends `request` to shard `shard` and reads the reply.
 *
 * @throws Error when the object answers anything but a 200 with a lock reply.
 * @example
 * const reply = await callLockObject(namespace, 3, { op: "release", keys, owner, token });
 */
export async function callLockObject(
  namespace: DurableObjectNamespaceLike,
  shard: number,
  request: LockObjectRequest,
): Promise<LockObjectReply> {
  const stub = namespace.get(namespace.idFromName(shardName(shard)));
  const response = await stub.fetch(
    new Request(LOCK_OBJECT_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    }),
  );
  const text = await response.text();
  if (response.status !== 200)
    throw new Error(
      `LockObject ${shardName(shard)} answered ${response.status} to ${request.op}: ${text.slice(0, 200)}`,
    );
  let reply: unknown;
  try {
    reply = JSON.parse(text);
  } catch {
    reply = undefined;
  }
  const { ok, token } = (reply ?? {}) as { ok?: unknown; token?: unknown };
  if (typeof ok !== "boolean" || (token !== undefined && typeof token !== "number"))
    throw new Error(`LockObject ${shardName(shard)} answered ${request.op} with no lock reply`);
  return token === undefined ? { ok } : { ok, token };
}
