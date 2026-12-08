/**
 * Stackra file contract:
 * Purpose: `WorkerBundleOptions`, the options of `createWorkerBundle`: the bundled services, the host suffix of their
 *          in-process origins, the bundle's own version proof and probe paths, the platform tick route and the
 *          fallback that answers what no service is mounted for (the app's front end).
 * Boundary: a type only. Every value is rendered by Runway from gen's facts and the destination's settings
 *           (configuration, not code); `WORKER_BUNDLE_DEFAULTS` holds the defaults.
 * Runtime: worker
 * Governing contract: ADR 0542 (amendment of 2026-12-08); STA-3622.
 */
import type { WorkerBundleMember } from "#worker/types/worker-bundle-member.type";
import type { WorkerBundleTick } from "#worker/types/worker-bundle-tick.type";
import type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";
import type { WorkerVersionProof } from "#worker/types/worker-version-proof.type";

/** Options of one bundle. */
export interface WorkerBundleOptions {
  /** The bundled services; names and mounts are unique. */
  readonly members: readonly WorkerBundleMember[];

  /**
   * The host suffix of the in-process origins (`stackra.internal`): a call to `https://<member>.<internalDomain>/…`
   * is answered by that member in process. Absent takes `WORKER_BUNDLE_DEFAULTS.internalDomain`.
   */
  readonly internalDomain?: string;

  /** The bundle's version proof; absent takes `WORKER_SERVICE_DEFAULTS.version`. */
  readonly version?: WorkerVersionProof;

  /** The bundle's own probe paths; absent takes `WORKER_SERVICE_DEFAULTS.probes`. */
  readonly probes?: { readonly health: string; readonly ready: string };

  /** The platform tick route; absent, the bundle has none and only Cron Triggers run its crons. */
  readonly tick?: WorkerBundleTick;

  /** Answers a request no service is mounted for (the front end); absent, such a request is the 404 envelope. */
  readonly fallback?: (
    request: Request,
    env: unknown,
    ctx: WorkerExecutionContext,
  ) => Promise<Response> | Response;
}
