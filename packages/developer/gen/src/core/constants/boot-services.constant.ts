/**
 * Stackra file contract:
 * Purpose: `BOOT_SERVICES`, the package services a service's generated code resolves from the container for what
 *          the service declares: the outbox's writer, relay and inbox, the event bus, the segments service, the
 *          workflow's automations and the queue worker (the boot), and the scheduler (the Encore cron endpoints of
 *          `emitEncoreCronJobs` and the Workers entry's Cron Triggers through `dispatchScheduled` both call
 *          `container.get(SchedulerService)`). Nothing injects them, so the wiring binds them from here.
 * Boundary: data only; `emitWiring` adds each one of a declared package to its worklist, in the engine wiring and the
 *           Workers wiring, which binds it with its dependencies from the package's manifest. It must name what
 *           `emitBoot`, the cron endpoints and the Workers entry resolve; a test checks every golden service's boot
 *           against its wiring. Without the scheduler row every minute tick failed with "Nothing binds
 *           SchedulerService" (found by the golden path, STA-3765); that row binds only where the service declares
 *           every package the scheduler service's tokens come from (`whenDeclared`).
 * Runtime: isomorphic
 * Governing contract: ADR 0511 (the outbox and inbox); ADR 0148 (decisions 4 and 6: the scheduler's tick, the queue
 *                     worker); ADR 0542 (decision 4: Cron Triggers); STA-2664 (n); STA-3765.
 */
import type { ClassRef } from "#core/types/class-ref.type";

/** For each set of packages, the services boot resolves when the service declares any of them. */
export const BOOT_SERVICES: readonly {
  readonly packages: readonly string[];
  readonly services: readonly ClassRef[];
  /**
   * Bound only when the service declares every package the service's constructor tokens come from (in its package's
   * manifest `services`). The scheduler's service takes `Locks` and `QueueService`: a Workers service declares both
   * (`stackra create --target workers` adds them), an engine starter may not, and binding it there would refuse gen
   * with `generated_dependency_missing`. Left out, such a service keeps its cron endpoints as they were.
   */
  readonly whenDeclared?: true;
}[] = [
  {
    packages: ["@stackra/outbox"],
    services: [
      { name: "OutboxWriterService", from: "@stackra/outbox/node" },
      { name: "OutboxRelayService", from: "@stackra/outbox/node" },
      { name: "InboxService", from: "@stackra/outbox/node" },
    ],
  },
  // The outbox depends on the bus, so boot connects one for either package.
  {
    packages: ["@stackra/outbox", "@stackra/events"],
    services: [{ name: "EventBus", from: "@stackra/events" }],
  },
  {
    packages: ["@stackra/segments"],
    services: [{ name: "SegmentService", from: "@stackra/segments/node" }],
  },
  {
    packages: ["@stackra/workflow"],
    services: [{ name: "AutomationService", from: "@stackra/workflow/node" }],
  },
  {
    packages: ["@stackra/queue"],
    services: [{ name: "QueueWorkerService", from: "@stackra/queue/node" }],
  },
  // The cron endpoints (engine) and the Cron Triggers (Workers) tick and fire through the scheduler service.
  {
    packages: ["@stackra/scheduler"],
    services: [{ name: "SchedulerService", from: "@stackra/scheduler" }],
    whenDeclared: true,
  },
];
