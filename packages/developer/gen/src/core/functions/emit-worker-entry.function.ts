/**
 * Stackra file contract:
 * Purpose: `emitWorkerEntry`, `.stackra/entry/worker.ts` of a Workers service: imports the registrations, the wiring
 *          narrowed to worker-loadable candidates (`isWorkerLoadable`), the route table, the queue handlers
 *          (`workerQueuesOf`), the cron handlers (`workerCronsOf`) and the invocation scopes of the selected drivers,
 *          and `export default createWorkerService(wiring, {...})`; re-exports each Durable Object class
 *          (`workerDurableObjectsOf`) so wrangler can bind it.
 * Boundary: pure. Every handler and binding name comes from the manifest and `ir.workers`/`ir.runwayConfig`: no literal
 *           a member writes. It imports `@stackra/app/worker`, never `@stackra/app/server`, and no `/node` entry except
 *           for a candidate that lists `worker` in its `runtimes` (ADR 0542 decision 5). Its header says
 *           `Runtime: worker`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 4 and 5); ADR 0295 (decision 8: runtime entries).
 */
import type { StackraManifest } from "@stackra/contracts";

import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The Workers entry of `ir`, or `undefined` without a Workers target.
 *
 * @throws Error when `ir.workers` is set, until lane `router` (STA-3397) fills it.
 */
export function emitWorkerEntry(
  ir: MemberIR,
  _manifest: StackraManifest,
): GeneratedFile | undefined {
  if (ir.workers === undefined) return undefined;
  throw new Error("not implemented in contract: emitWorkerEntry (STA-3397, lane router)");
}
