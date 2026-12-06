/**
 * Stackra file contract:
 * Purpose: `LockObject`, the Durable Object class behind the `durable_object` lock driver: one shard of lock keys, each
 *          with its holder, lease expiry and last fencing token in transactional storage; answers acquire, renew and
 *          release requests over `fetch` (JSON in, JSON out).
 * Boundary: the generated Workers entry re-exports it and Runway binds it (`durable_objects.bindings`, a
 *           `new_sqlite_classes` migration) when config selects the driver (gen's `WORKER_DURABLE_OBJECT_CLASSES`). It
 *           keeps no secret and no tenant data: keys are opaque strings. Its clock is the runtime's `Date.now()`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import type { DurableObjectStateLike } from "#worker/types/durable-object-state-like.type";

/**
 * One shard of locks.
 *
 * @example
 * // .stackra/entry/worker.ts
 * export { LockObject } from "@stackra/locking/worker";
 */
export class LockObject {
  /** The object's state. */
  protected readonly state: DurableObjectStateLike;

  /**
   * @param state - the runtime's object state.
   * @param _env - the Worker's bindings (unused).
   */
  constructor(state: DurableObjectStateLike, _env: unknown) {
    this.state = state;
  }

  /**
   * Answers one acquire, renew or release request.
   *
   * @throws Error always, until lane `cache-locks` (STA-3397) fills it.
   */
  fetch(_request: Request): Promise<Response> {
    throw new Error("not implemented in contract: LockObject.fetch (STA-3397, lane cache-locks)");
  }
}
