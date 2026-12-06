/**
 * Stackra file contract:
 * Purpose: `WORKER_DURABLE_OBJECT_CLASSES`, the Durable Object classes a Workers service exports and binds when a
 *          config value selects the driver that needs it: for each, the config field and value that select it, the
 *          class and the module it comes from, and the config field naming its binding.
 * Boundary: data only; `workerDurableObjectsOf` reads it against the service's Runway config. Adding a Durable Object
 *           driver is one row here, never a branch in an emitter (configuration, not code).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import type { WorkerDurableObjectClass } from "#core/types/worker-durable-object-class.type";

/** Every Durable Object class a Stackra driver needs. */
export const WORKER_DURABLE_OBJECT_CLASSES: readonly WorkerDurableObjectClass[] = [
  {
    selectedBy: "locking.driver",
    driver: "durable_object",
    className: "LockObject",
    from: "@stackra/locking/worker",
    binding: { field: "locking.durableObject.binding", fallback: "LOCKS" },
  },
  {
    selectedBy: "cache.driver",
    driver: "durable_object",
    className: "CacheObject",
    from: "@stackra/cache/worker",
    binding: { field: "cache.durableObject.binding", fallback: "CACHE_OBJECTS" },
  },
  {
    selectedBy: "realtime.driver",
    driver: "durable_object",
    className: "RealtimeRoomObject",
    from: "@stackra/realtime/worker",
    binding: { field: "realtime.durableObject.binding", fallback: "REALTIME_ROOMS" },
  },
];
