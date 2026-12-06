/**
 * Stackra file contract:
 * Purpose: `WORKER_CRON_TASKS`, the named minute tasks a Workers service's Cron Trigger plan may carry beside the
 *          scheduler, each with the package whose presence in the service plans it: `relay` (the outbox relay pass,
 *          @stackra/outbox/worker `relayOutbox`), `sweep` (the minute sweep that publishes again a job whose Queues
 *          message was lost or dead-lettered, @stackra/queue/worker `publishDueJobs`; it answers 0 unless the service
 *          selects `queue.driver: cloudflare_queues`) and `workflows` (the native workflow runner's tick,
 *          @stackra/workflow `tickWorkflows`).
 * Boundary: data only, in run order. `workerCronsOf` appends a task to the minute trigger when the service runs its
 *           package; the generated entry hands `dispatchScheduled` one handler per task name; `cronTriggerPlanOf`
 *           refuses any other name.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0078 (the outbox relay); ADR 0148 (decision 3: no job is stranded).
 */

/** Each minute task's name and the package that brings it, in run order. */
export const WORKER_CRON_TASKS = [
  { name: "relay", package: "@stackra/outbox" },
  // After the relay, so a relay that throws never holds the sweep back (each task is a step of its own).
  { name: "sweep", package: "@stackra/queue" },
  { name: "workflows", package: "@stackra/workflow" },
] as const;
