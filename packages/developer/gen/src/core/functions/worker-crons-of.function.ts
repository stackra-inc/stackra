/**
 * Stackra file contract:
 * Purpose: `workerCronsOf`, the Cron Triggers of a Workers service from `cronJobsOf(ir, manifest)` and
 *          `ir.workers.cronMode`: in `tick` mode one `* * * * *` trigger that runs `tick` (every cron action and every
 *          stored schedule, each in its own time zone); in `triggers` mode one trigger per UTC cron action
 *          (`fire:<key>`) plus the minute trigger for stored schedules and any action with another time zone. The
 *          outbox relay pass rides the minute trigger (`relay`) when the service writes an outbox.
 * Boundary: pure. Cron Triggers fire in UTC; an expression is passed through unchanged, so wrangler validates it.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4).
 */
import type { StackraManifest } from "@stackra/contracts";

import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/**
 * The Cron Triggers of `ir`.
 *
 * @throws Error always, until lane `scheduler` (STA-3397) fills it.
 */
export function workerCronsOf(
  _ir: MemberIR,
  _manifest: StackraManifest,
): WorkerBuildFacts["crons"] {
  throw new Error("not implemented in contract: workerCronsOf (STA-3397, lane scheduler)");
}
