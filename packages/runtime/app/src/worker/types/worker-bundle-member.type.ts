/**
 * Stackra file contract:
 * Purpose: `WorkerBundleMember`, one service of a one-Worker app bundle (`createWorkerBundle`): its name (the host
 *          label of its in-process origin), its `WorkerService` (the default export of its generated
 *          `.stackra/entry/worker.ts`), the path prefix it is mounted under, the queues it consumes, the Cron Trigger
 *          expressions it runs and its probe paths.
 * Boundary: a type only. Runway renders one row per bundled service from gen's facts into the bundle entry
 *           (`renderWorkerBundleEntry` of `@stackra/runway`); nothing here is written by hand in an app.
 * Runtime: worker
 * Governing contract: ADR 0542 (amendment of 2026-12-08: the one-Worker bundle); STA-3622.
 */
import type { WorkerService } from "#worker/types/worker-service.type";

/** One bundled service. */
export interface WorkerBundleMember {
  /**
   * The service's name: lower-case letters, digits and dashes. It is the host label of the service's in-process
   * origin (`https://<name>.<internalDomain>`), which a sibling's `clients.producers` names.
   */
  readonly name: string;

  /** The service's handlers: the default export of its generated Workers entry. */
  readonly service: WorkerService;

  /**
   * The path prefix public requests reach the service under (`/orders`); `/` mounts it at the root. The prefix is
   * stripped before the service sees the request, so its route table is the one it has on its own Worker.
   */
  readonly mount: string;

  /** The queue names the service consumes (gen's facts names, before any per-environment prefix). */
  readonly queues?: readonly string[];

  /** The Cron Trigger expressions the service runs. */
  readonly crons?: readonly string[];

  /** The service's probe paths; absent takes `WORKER_SERVICE_DEFAULTS.probes`. */
  readonly probes?: { readonly health: string; readonly ready: string };
}
