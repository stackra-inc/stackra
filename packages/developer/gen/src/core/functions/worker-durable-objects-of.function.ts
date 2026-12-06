/**
 * Stackra file contract:
 * Purpose: `workerDurableObjectsOf`, the Durable Object classes a Workers service exports and binds: each row of
 *          `WORKER_DURABLE_OBJECT_CLASSES` whose `selectedBy` field the service's Runway config (any Workers
 *          environment) sets to its driver, with the binding name read from its config field or its fallback.
 * Boundary: pure. A class is listed once, with the binding name the first Workers environment that sets one names (the
 *           binding is a code fact of the one entry every environment shares), else the row's fallback, which equals the
 *           config schema's default. Adding a Durable Object driver is a row in `WORKER_DURABLE_OBJECT_CLASSES`, never a
 *           branch here.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import { WORKER_DURABLE_OBJECT_CLASSES } from "#core/constants/worker-durable-object-classes.constant";
import { workerConfigValues } from "#core/functions/worker-config-values.function";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/**
 * The Durable Objects of `ir`.
 *
 * @param ir - the member read by discovery, with its Workers target and Runway values.
 * @example
 * // runway.yaml production: config: { locking: { driver: durable_object } }
 * workerDurableObjectsOf(ir); // [{ binding: "LOCKS", className: "LockObject", from: "@stackra/locking/worker" }]
 */
export function workerDurableObjectsOf(ir: MemberIR): WorkerBuildFacts["durableObjects"] {
  if (ir.workers === undefined) return [];
  return WORKER_DURABLE_OBJECT_CLASSES.filter((row) =>
    workerConfigValues(ir, row.selectedBy).includes(row.driver),
  ).map((row) => {
    const named = workerConfigValues(ir, row.binding.field).find(
      (value): value is string => typeof value === "string" && value !== "",
    );
    return { binding: named ?? row.binding.fallback, className: row.className, from: row.from };
  });
}
