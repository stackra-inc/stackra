/**
 * Stackra file contract:
 * Purpose: `WORKER_RESOURCE_BINDINGS`, the Workers bindings a service's selected drivers read, by the config value that
 *          selects each: the Hyperdrive database (`database.driver: hyperdrive`), the R2 bucket of the file system
 *          (`filesystem.disk: r2`) and the KV namespace of the cache (`cache.driver: workers`), each with the config
 *          field naming its binding and the fallback that equals the config schema's default.
 * Boundary: data only; `emitWorkerFacts` reads it against the service's Runway values in its Workers environments, and
 *           `emitWorkerEntry` reads the database row for the invocation scope. Adding a binding-backed Workers driver is
 *           a row here, never a branch in an emitter (configuration, not code).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2, 3 and 4).
 */
import type { WorkerResourceBinding } from "#core/types/worker-resource-binding.type";

/** Every binding a Stackra Workers driver reads, besides the Durable Objects (`WORKER_DURABLE_OBJECT_CLASSES`). */
export const WORKER_RESOURCE_BINDINGS: readonly WorkerResourceBinding[] = [
  {
    facts: "database",
    selectedBy: "database.driver",
    driver: "hyperdrive",
    binding: { field: "database.hyperdrive.binding", fallback: "HYPERDRIVE" },
  },
  {
    facts: "buckets",
    selectedBy: "filesystem.disk",
    driver: "r2",
    binding: { field: "filesystem.r2.binding", fallback: "FILES" },
  },
  {
    facts: "kv",
    selectedBy: "cache.driver",
    driver: "workers",
    binding: { field: "cache.workers.binding", fallback: "CACHE" },
  },
];
