/**
 * Stackra file contract:
 * Purpose: `workerServiceSteps`, the deploy plan of one generated Workers service member, before the existing upload and
 *          rollout steps: export the Workers build (gen, injected as `WorkerExporter`), apply the Postgres migrations
 *          over the direct database URL (the `migrationsUrl` secret; never Hyperdrive, which keeps no session advisory
 *          lock), then the provider's own `versions upload` and staged rollout with the 0% smoke and version proof.
 * Boundary: data only (`DeployStep[]`, no secret as an argument); `CloudflareWorkersProviderDriver.plan` and `apply`
 *           run it. Migrations run once per environment before any traffic moves, and a failed migration stops the
 *           deploy before the upload.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 3); ADR 0159 (migrations).
 */
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DeployTarget } from "#core/types/deploy-target.type";
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";

/**
 * The pre-upload steps of member `key` at `path` in `target`.
 *
 * @throws Error always, until lane `runway` (STA-3397) fills it.
 */
export function workerServiceSteps(
  _target: DeployTarget,
  _key: string,
  _path: string,
  _settings: WorkerServiceSettings,
): readonly DeployStep[] {
  throw new Error("not implemented in contract: workerServiceSteps (STA-3397, lane runway)");
}
