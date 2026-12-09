/**
 * Stackra file contract:
 * Purpose: `SYSTEM_ACTOR_ALLOWED`, the runtime source files reviewed to create a platform actor (`ActorKind.System`),
 *          each with the number of lines it may hold and the reason that work is genuinely the platform's own: a
 *          scheduler tick, a queue worker, a relay reading its own service's rows. Every other file under
 *          `packages/runtime/*` that makes a System actor fails the `system-actor-fallback` check.
 * Boundary: data only; `structureFindings` passes a file's entry to `checkSystemActorFallback`. An entry is the review's
 *           record, not a licence for wire input: a file whose actor can come from an envelope, a request body or a
 *           message the service did not write never belongs here (STA-3981: the inbox ran a forged envelope as the
 *           platform actor and was the reason for the check). A ratchet: lower a count when a line goes, never raise
 *           one or add a file without a reason a reviewer accepts.
 * Runtime: node
 * Governing contract: ADR 0495 (decision 2, amendment of 2026-12-09); ADR 0098 (the verified actor); STA-3981.
 */
import type { SystemActorAllowance } from "#node/types/system-actor-allowance.type";

/** Reviewed platform-actor lines, per repository-relative file. */
export const SYSTEM_ACTOR_ALLOWED: Readonly<Record<string, SystemActorAllowance>> = Object.freeze({
  "packages/runtime/outbox/src/node/services/outbox-relay.service.ts": {
    count: 2,
    reason:
      "the relay reads this service's own outbox rows, which its own transaction wrote (never wire input), so a row " +
      "stored with no actor was written outside an action call by the platform itself and runs in no tenant; the " +
      "relay's own isolation unit, not a received event",
  },
  "packages/runtime/queue/src/core/functions/in-delivered-job-owner.function.ts": {
    count: 1,
    reason:
      "the queue worker's row work on a job it claimed from its own queue table, in the scope stored with the job: " +
      "the worker is the platform and no request or message body names it",
  },
  "packages/runtime/queue/src/core/functions/read-job.function.ts": {
    count: 1,
    reason:
      "names the kind a job runs as from its own action's declared `actors` (`Job`, else `System`), a declaration " +
      "in source and never an input; the call's own caller still has to be allowed by those `actors`",
  },
  "packages/runtime/scheduler/src/core/services/scheduler.service.ts": {
    count: 1,
    reason:
      "stamps a scheduled run's origin with the scheduler's own system actor in the scope the schedule was created " +
      "for, which the platform wrote (ADR 0495 decision 2); a schedule is never created from wire input",
  },
  "packages/runtime/workflow/src/node/workflow.explorer.ts": {
    count: 2,
    reason:
      "the origin of a run an in-process event starts when that event carries no actor (an automation started by a " +
      "platform event); the run is the start-triggered-automations action, which lists `System` in its `actors`. " +
      "Follow-up: confirm a received envelope's actor never reaches this default (it gets the no-grants principal " +
      "at the inbox, STA-3981)",
  },
});
