/**
 * Stackra file contract:
 * Purpose: `roomNamespace(binding)`, the Durable Object namespace of `RealtimeRoomObject` bound under the name
 *          `realtime.durableObject.binding` gives, checked to be a namespace.
 * Boundary: reads the binding through `workerBinding`, so it runs in a Worker only (tests mock `workerBinding`). A
 *           binding is never named by a literal: the name comes from config. A missing or wrong binding is a
 *           `TypeError` naming it, raised when the driver or the upgrade hook first needs it.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5: configuration, not code).
 */
import { workerBinding } from "#worker/functions/worker-binding.function";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";

/** Whether `value` is a Durable Object namespace. */
function isNamespace(value: unknown): value is DurableObjectNamespaceLike {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { idFromName?: unknown }).idFromName === "function" &&
    typeof (value as { get?: unknown }).get === "function"
  );
}

/**
 * The room objects' namespace bound as `binding`.
 *
 * @throws TypeError when the Worker has no Durable Object namespace under that name.
 * @example
 * const rooms = roomNamespace(config.durableObject.binding);
 */
export function roomNamespace(binding: string): DurableObjectNamespaceLike {
  const bound = workerBinding(binding);
  if (!isNamespace(bound))
    throw new TypeError(
      `realtime.durableObject.binding names "${binding}", but the Worker has no Durable Object namespace bound under it`,
    );
  return bound;
}
