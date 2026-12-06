/**
 * Stackra file contract:
 * Purpose: `workerServiceSteps`, the deploy plan of one generated Workers service member, before the existing upload and
 *          rollout steps: export the Workers build (`stackra runway workers:export`, gen behind the injected
 *          `WorkerExporter`), apply the Postgres migrations over the direct database URL (`stackra db migrate`; the job
 *          maps the member's `migrationsUrl` secret to `DATABASE_DIRECT_URL` for that one command, never Hyperdrive,
 *          which keeps no session advisory lock, and the migrator refuses a pooled host itself with
 *          `assertDirectConnection`), then the provider's own `versions upload` and staged rollout with the 0% smoke and
 *          version proof.
 * Boundary: data only (`DeployStep[]`, no secret as an argument: the URL travels in the command's environment);
 *           `CloudflareWorkersProviderDriver.plan` and `apply` run it. Migrations run once per environment before any
 *           traffic moves, and a failed migration stops the deploy before the upload. With the facts in hand, a service
 *           with no database plans no migration.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 3); ADR 0159 (migrations: `stackra db migrate` is the release step).
 */
import { DIRECT_DATABASE_URL_VARIABLE } from "#core/constants/direct-database-url-variable.constant";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DeployTarget } from "#core/types/deploy-target.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";

/**
 * The pre-upload steps of member `key` at `path` in `target`.
 *
 * @param target - the deploy target (its environment names the migrations' environment).
 * @param key - the runway member key.
 * @param path - the member folder, relative to the repository root.
 * @param settings - the member's parsed `service` block; its `migrationsUrl` is the secret the migrate step reads.
 * @param facts - gen's facts when already exported: a service with no database then plans no migration.
 * @example
 * workerServiceSteps(target, "example", "services/example", settings);
 * // [{ command: "pnpm", args: ["exec", "stackra", "runway", "workers:export", …] },
 * //  { command: "pnpm", args: ["exec", "stackra", "db", "migrate", "--env", "staging"], cwd: "services/example" }]
 */
export function workerServiceSteps(
  target: DeployTarget,
  key: string,
  path: string,
  settings: WorkerServiceSettings,
  facts?: WorkerBuildFacts,
): readonly DeployStep[] {
  const migrate = facts === undefined || facts.database !== undefined;
  return [
    // gen writes the entry, the routes and the facts under the member's `.stackra/` (ADR 0542 decision 1).
    {
      command: "pnpm",
      args: [
        "exec",
        "stackra",
        "runway",
        "workers:export",
        "--env",
        target.environment,
        "--member",
        key,
      ],
    },
    // The release step over the direct URL: `settings.migrationsUrl` is mapped to the migrator's variable by the job.
    ...(migrate
      ? [
          {
            command: "pnpm",
            args: ["exec", "stackra", "db", "migrate", "--env", target.environment],
            cwd: path,
            // A reference to the job's variable, resolved by `apply`; the value never becomes an argument or a line.
            env: { [DIRECT_DATABASE_URL_VARIABLE]: `$${settings.migrationsUrl}` },
          },
        ]
      : []),
  ];
}
