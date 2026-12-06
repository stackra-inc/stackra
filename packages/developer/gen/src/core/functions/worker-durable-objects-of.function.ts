/**
 * Stackra file contract:
 * Purpose: `workerDurableObjectsOf`, the Durable Object classes a Workers service exports and binds: each row of
 *          `WORKER_DURABLE_OBJECT_CLASSES` whose `selectedBy` field the service's Runway config (any Workers
 *          environment) sets to its driver, with the binding name read from its config field or its fallback.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/**
 * The Durable Objects of `ir`.
 *
 * @throws Error always, until lane `router` (STA-3397) fills it.
 */
export function workerDurableObjectsOf(_ir: MemberIR): WorkerBuildFacts["durableObjects"] {
  throw new Error("not implemented in contract: workerDurableObjectsOf (STA-3397, lane router)");
}
