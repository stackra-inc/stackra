/**
 * Stackra file contract:
 * Purpose: `emitWorkerFacts`, `.stackra/worker/stackra-worker.json`: the `WorkerBuildFacts` Runway renders the wrangler
 *          bindings from (queues from `workerQueuesOf`, crons from `workerCronsOf`, Durable Objects from
 *          `workerDurableObjectsOf`, the database from `usesDatabase`, buckets and KV from the selected drivers' binding
 *          config fields, secrets from the `@Secret` names).
 * Boundary: pure; JSON with sorted keys and a trailing newline so the file is stable. Names only, never ids or values.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2).
 */
import type { StackraManifest } from "@stackra/contracts";

import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The facts file of `ir`, or `undefined` without a Workers target.
 *
 * @throws Error when `ir.workers` is set, until lane `router` (STA-3397) fills it.
 */
export function emitWorkerFacts(
  ir: MemberIR,
  _manifest: StackraManifest,
): GeneratedFile | undefined {
  if (ir.workers === undefined) return undefined;
  throw new Error("not implemented in contract: emitWorkerFacts (STA-3397, lane router)");
}
