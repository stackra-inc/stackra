/**
 * Stackra file contract:
 * Purpose: `DurableObjectNamespaceLike`, a Durable Object binding as @stackra/locking reads it: a namespace that names
 *          an object by key and hands a stub that answers `fetch`.
 * Boundary: a type only, structurally a subset of the runtime's own `DurableObjectNamespace`, so this package needs no
 *           Workers type package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** A Durable Object binding. */
export interface DurableObjectNamespaceLike {
  /** The id of the object named `name`. */
  readonly idFromName: (name: string) => unknown;
  /** A stub of the object with `id`. */
  readonly get: (id: unknown) => { readonly fetch: (request: Request) => Promise<Response> };
}
