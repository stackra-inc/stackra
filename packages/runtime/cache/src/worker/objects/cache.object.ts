/**
 * Stackra file contract:
 * Purpose: `CacheObject`, the Durable Object class behind the `durable_object` cache driver: one shard of cache entries
 *          and tag sets in transactional storage, answering get, put, add, forget and forget-tag requests over `fetch`
 *          (JSON in, JSON out), with expiry on an alarm.
 * Boundary: the generated Workers entry re-exports it and Runway binds it when config selects the driver (gen's
 *           `WORKER_DURABLE_OBJECT_CLASSES`). Values are what the driver sends (already namespaced by call scope), so a
 *           shard never mixes tenants under one key.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150.
 */

/**
 * One shard of cache entries.
 *
 * @example
 * // .stackra/entry/worker.ts
 * export { CacheObject } from "@stackra/cache/worker";
 */
export class CacheObject {
  /** The runtime's object state (transactional storage and alarms). */
  protected readonly state: unknown;

  /**
   * @param state - the runtime's object state.
   * @param _env - the Worker's bindings (unused).
   */
  constructor(state: unknown, _env: unknown) {
    this.state = state;
  }

  /**
   * Answers one cache request.
   *
   * @throws Error always, until lane `cache-locks` (STA-3397) fills it.
   */
  fetch(_request: Request): Promise<Response> {
    throw new Error("not implemented in contract: CacheObject.fetch (STA-3397, lane cache-locks)");
  }
}
