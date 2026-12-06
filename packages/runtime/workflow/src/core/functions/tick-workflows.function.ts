/**
 * Stackra file contract:
 * Purpose: `tickWorkflows(container, at)`, one pass of the native workflow runner from a timer the runtime owns: the
 *          Workers target's minute Cron Trigger (the `workflows` task of @stackra/scheduler/worker `dispatchScheduled`)
 *          calls it with the firing's scheduled time, so waits that came due, runs past their timeout and runs whose
 *          runner died are advanced once a minute without the `work` poll loop, which a Worker cannot keep.
 * Boundary: resolves the bound `WorkflowRunner`; when it is the `NativeWorkflowRunnerDriver` it runs `tick(at)` (one
 *           pass, no timer: each due run under its own lock, each row in its owner's isolation) and answers how many
 *           runs advanced; another runner (one that schedules its own work) or none bound answers 0 and does nothing.
 *           The runner must be connected (`WorkflowExplorer` at boot); a tick of an unconnected runner throws its own
 *           error. Overlapping minute firings are safe: each run is advanced under its lock and a lapsed signal is
 *           removed once.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4: Cron Triggers drive the minute work); ADR 0102 (decision 1); ADR 0292
 *                     (decision 2).
 */
import { WorkflowRunner } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";

import { NativeWorkflowRunnerDriver } from "#core/drivers/native-workflow-runner.driver";

/**
 * Advances the native runner's due runs at `at`.
 *
 * @param container - the invocation's container; reads the bound `WorkflowRunner`.
 * @param at - the instant the tick acts at: the Cron Trigger firing's scheduled time.
 * @returns how many runs advanced; 0 when the bound runner is not the native one.
 * @example
 * // .stackra/entry/worker.ts: the minute trigger's `workflows` task
 * const tasks = { workflows: tickWorkflows };
 */
export async function tickWorkflows(
  container: Pick<Container, "get" | "has">,
  at: Date,
): Promise<number> {
  if (!container.has(WorkflowRunner)) return 0;
  const runner = container.get(WorkflowRunner);
  return runner instanceof NativeWorkflowRunnerDriver ? runner.tick(at) : 0;
}
