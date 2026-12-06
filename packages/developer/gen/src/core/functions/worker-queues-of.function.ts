/**
 * Stackra file contract:
 * Purpose: `workerQueuesOf`, the Cloudflare Queues of a Workers service: one per job queue of `jobQueues(manifest)`
 *          (`queue.<name>`, carries jobs, consumed here) and one per integration event topic the service publishes or
 *          subscribes (`integrationWireNames`, carries events; consumed when the service subscribes), each with its
 *          producer binding from `queue.broker.cloudflareQueues` (`bindingPrefix` plus the SCREAMING_SNAKE name, or
 *          its `bindings` override).
 * Boundary: pure. The queue names equal the engine's topic names (`encoreNameOf`), so an app can move between targets
 *           without renaming a queue.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (outbox delivery).
 */
import type { StackraManifest } from "@stackra/contracts";

import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/**
 * The queues of `ir`.
 *
 * @throws Error always, until lane `queue` (STA-3397) fills it.
 */
export function workerQueuesOf(
  _ir: MemberIR,
  _manifest: StackraManifest,
): WorkerBuildFacts["queues"] {
  throw new Error("not implemented in contract: workerQueuesOf (STA-3397, lane queue)");
}
