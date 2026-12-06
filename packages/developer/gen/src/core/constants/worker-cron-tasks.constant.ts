/**
 * Stackra file contract:
 * Purpose: `WORKER_CRON_TASKS`, the named minute tasks a Workers service's Cron Trigger plan may carry beside the
 *          scheduler, each with the package whose presence in the service plans it: `relay` (the outbox relay pass,
 *          @stackra/outbox/worker `relayOutbox`) and `workflows` (the native workflow runner's tick, @stackra/workflow
 *          `tickWorkflows`).
 * Boundary: data only, in run order. `workerCronsOf` appends a task to the minute trigger when the service runs its
 *           package; the generated entry hands `dispatchScheduled` one handler per task name; `cronTriggerPlanOf`
 *           refuses any other name.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0078 (the outbox relay).
 */

/** Each minute task's name and the package that brings it, in run order. */
export const WORKER_CRON_TASKS = [
  { name: "relay", package: "@stackra/outbox" },
  { name: "workflows", package: "@stackra/workflow" },
] as const;
