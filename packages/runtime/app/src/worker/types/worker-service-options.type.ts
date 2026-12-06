/**
 * Stackra file contract:
 * Purpose: `WorkerServiceOptions`, what the generated Workers entry passes `createWorkerService`: the route table, the
 *          queue handlers by queue name, the cron handlers by cron expression, the per-invocation scopes, the
 *          isolate boot hook, the WebSocket upgrade hook, the Secrets Store refs, the version proof, the probe paths,
 *          the environment name and Runway's `config` values per environment.
 * Boundary: a type only. Every value comes from gen, which reads it from the manifest and Runway's settings: nothing
 *           here is a literal a member writes. Absent optional values take `WORKER_SERVICE_DEFAULTS`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1, 2 and 4).
 */
import type { Container } from "@stackra/container";

import type { BootOptions } from "#core/types/boot-options.type";

import type { WorkerCronHandler } from "#worker/types/worker-cron-handler.type";
import type { WorkerInvocation } from "#worker/types/worker-invocation.type";
import type { WorkerInvocationScope } from "#worker/types/worker-invocation-scope.type";
import type { WorkerQueueHandler } from "#worker/types/worker-queue-handler.type";
import type { WorkerRoute } from "#worker/types/worker-route.type";
import type { WorkerSecretRef } from "#worker/types/worker-secret-ref.type";
import type { WorkerUpgradeHandler } from "#worker/types/worker-upgrade-handler.type";
import type { WorkerVersionProof } from "#worker/types/worker-version-proof.type";

/** The inputs of one Workers service. */
export interface WorkerServiceOptions {
  /** The route table (`.stackra/worker/routes.ts`). */
  readonly routes: readonly WorkerRoute[];

  /** The handler of each consumed queue, by queue name; a batch of a queue not listed is retried and reported. */
  readonly queues?: Readonly<Record<string, WorkerQueueHandler>>;

  /** The handler of each Cron Trigger, by its cron expression; a firing of an expression not listed is reported. */
  readonly crons?: Readonly<Record<string, WorkerCronHandler>>;

  /** Wrappers run around every invocation's work, outermost first (the database's `hyperdriveInvocation`). */
  readonly scopes?: readonly WorkerInvocationScope[];

  /**
   * Runs once per isolate after the container boots and before the first invocation's work: the generated boot's
   * connects (policies, extensions, the database driver's isolate-level setup). It opens no I/O that outlives it.
   */
  readonly boot?: (container: Container, invocation: WorkerInvocation) => Promise<void>;

  /** Answers WebSocket upgrades before the route table (realtime rooms). */
  readonly upgrade?: WorkerUpgradeHandler;

  /** Secrets read from Secrets Store bindings once per isolate, before boot. */
  readonly secrets?: readonly WorkerSecretRef[];

  /** The version proof; absent takes `WORKER_SERVICE_DEFAULTS.version`. */
  readonly version?: WorkerVersionProof;

  /** The probe paths; absent takes `WORKER_SERVICE_DEFAULTS.probes`. */
  readonly probes?: { readonly health: string; readonly ready: string };

  /** The environment name (`STACKRA_ENVIRONMENT`) the config layer reads; absent reads it from the bindings. */
  readonly environment?: string;

  /**
   * Runway's `config` values (`#stackra/runway-config`), environment to config key to fields: only the running
   * environment's are applied (ADR 0296), so a Workers environment's `database.driver: hyperdrive` selects the driver.
   */
  readonly runway?: BootOptions["runway"];
}
