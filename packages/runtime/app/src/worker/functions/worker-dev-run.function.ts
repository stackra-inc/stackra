/**
 * Stackra file contract:
 * Purpose: `workerDevRun(env, environment?)`, the one gate the generated Workers boot asks before it seeds the dev
 *          owner (the scope root, the dev scope or tenant, the owner snapshot), or keeps an invocation on one database
 *          session (STA-3793): it answers a `WorkerDevRun` only for the local `stackra dev` run of the service, and
 *          `undefined` everywhere else.
 * Boundary: pure over its arguments (a missing `environment` is read from the one environment reader, which the
 *           isolate settled at boot, and only after the first two checks pass). All three must hold, so no single
 *           forgotten or copied variable can turn it on:
 *           - the `WORKER_DEV_RUN` binding holds one of its known values (only `stackra dev` writes it, into
 *             `.dev.vars`, which `wrangler deploy` never reads, and Runway refuses the name for a deployed Worker);
 *           - the platform report is a developer machine running locally (`WORKER_PLATFORM`: `local`, not `test`);
 *           - the running environment is `dev` (the reader refuses `dev` on a deployed platform).
 *           Any other value, a missing binding or a non-string binding answers `undefined`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1 and 3); ADR 0296 (amendment 2026-11-26: the environment comes from the
 *                     runtime only); ADR 0206 (amendment of 2026-11-26: dev-only behaviour never reaches a deployment);
 *                     STA-3793.
 */
import { StackraEnvironment } from "@stackra/config";

import { runningEnvironment } from "#server/functions/running-environment.function";
import { WORKER_DEV_RUN } from "#worker/constants/worker-dev-run.constant";
import { WORKER_PLATFORM } from "#worker/constants/worker-platform.constant";
import type { WorkerDevRun } from "#worker/types/worker-dev-run.type";

/** The values `WORKER_DEV_RUN.variable` may hold, for the membership check. */
const KNOWN_VALUES: ReadonlySet<string> = new Set(Object.values(WORKER_DEV_RUN.values));

/**
 * The local `stackra dev` run of this isolate, or `undefined` when it is anything else.
 *
 * @param env - the invocation's raw bindings (`WorkerInvocation.env`).
 * @param environment - the running environment; the isolate's settled answer by default (`runningEnvironment()`),
 *                      read only once the marker and the platform hold, so a deployed isolate never asks the reader.
 * @example
 * // the generated Workers boot
 * const devRun = workerDevRun(invocation.env);
 * if (devRun !== undefined) await hyperdriveInvocation(() => seedTheDevData(container));
 */
export function workerDevRun(
  env: Readonly<Record<string, unknown>>,
  environment?: StackraEnvironment,
): WorkerDevRun | undefined {
  const marker = env[WORKER_DEV_RUN.variable];
  // The marker first: a deployed isolate never has it, so it answers without asking anything else.
  if (typeof marker !== "string" || !KNOWN_VALUES.has(marker)) return undefined;
  // A developer machine running `wrangler dev` (`local`); the workerd test harness (`test`) is not a dev run.
  if (env[WORKER_PLATFORM.variable] !== WORKER_PLATFORM.machines.local.name) return undefined;
  // The reader's answer, which is `dev` only on a developer machine.
  if ((environment ?? runningEnvironment()) !== StackraEnvironment.Dev) return undefined;
  return { singleSession: marker === WORKER_DEV_RUN.values.pglite };
}
