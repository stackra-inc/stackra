/**
 * Stackra file contract:
 * Purpose: `DurableObjectNamespaceLike`, a Durable Object namespace binding as @stackra/realtime uses it: an id from a
 *          name, and the stub of an id.
 * Boundary: a structural subset of the Workers `DurableObjectNamespace`, so no Cloudflare type package is needed
 *           (ADR 0542 decision 5). The binding is found by the name `realtime.durableObject.binding` gives.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import type { DurableObjectStubLike } from "#worker/types/durable-object-stub-like.type";

/** A namespace of objects. */
export interface DurableObjectNamespaceLike {
  /** The id of the object named `name` (the same name always gives the same object). */
  idFromName: (name: string) => unknown;

  /** The stub of the object with `id`. */
  get: (id: unknown) => DurableObjectStubLike;
}
