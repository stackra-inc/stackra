/**
 * Stackra file contract:
 * Purpose: `inDeliveredJobOwner`, runs the row work of a job a broker delivered (one with no reservation claim) in the
 *          isolation of the job's own scope, as the queue worker's system actor: the claim of its row, its removal,
 *          retry, release or dead letter, and the next link of its chain. A delivered job carries its scope, and its
 *          row's tenant is the tenant of that scope, so the work reads and writes that tenant's row only.
 * Boundary: isomorphic; no logic of its own beyond choosing the isolation. With no `CallIsolation` bound the work runs
 *           as it is (a platform call, which matches no tenant row: row-level security fails closed). Shared by the
 *           engine target's runner (through `runClaimedJob`) and the Workers target's `consumeJobBatch`, so a delivered
 *           job's rows are touched the same way on both.
 * Runtime: isomorphic
 * Governing contract: ADR 0495 (decision 2: the call isolation); ADR 0239 (2026-11-07 amendment, gaps A and C); ADR 0542
 *                     (decision 4).
 */
import type { Resolver } from "@stackra/actions";
import { CallIsolation } from "@stackra/actions/contracts";
import { ActorKind } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";

import type { QueuedJob } from "#contracts/types/queued-job.type";

/** The actor a delivered job's row work runs as, in the job's scope: the worker's system actor. */
const WORKER_ACTOR: Actor = Object.freeze({ kind: ActorKind.System, id: "sys_queue_worker" });

/**
 * Runs `work` in the isolation of `job`'s scope when `resolver` binds a `CallIsolation`, else as it is.
 *
 * @example
 * const claimed = await inDeliveredJobOwner(container, job, () => driver.claim(job, now));
 */
export function inDeliveredJobOwner<T>(
  resolver: Resolver,
  job: QueuedJob,
  work: () => Promise<T>,
): Promise<T> {
  if (!resolver.has(CallIsolation)) return work();
  return resolver.get(CallIsolation).run(WORKER_ACTOR, job.scope, () => work(), {
    readOnly: false,
  });
}
