/**
 * Stackra file contract:
 * Purpose: `prepareEnvRead(input)`, the shared start of `runway env check --values` and `runway env orphans`: proves
 *          the CI job by its GitHub OIDC token, or a runner the root runway accepts for the environment (`proveRunner`,
 *          ADR 0523 amendment of 2026-12-09), names the environment's sops scope (`products/<project>/<env>`, ADR
 *          0525) and gives its homes: every deployable member's gen `env` rows needed there plus its runway
 *          `secrets:`.
 * Boundary: reads files and the proof only (the OIDC token, or the runner's vault login); never a value. One job decrypts one scope, so only the given
 *           environment is read.
 * Runtime: node
 * Governing contract: ADR 0525; ADR 0173 (amendment 2026-11-04, decision 4); STA-2104; ADR 0523 (amendment of
 *                     2026-12-09, STA-3856).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { EnvRow } from "#core/types/env-row.type";
import { deployPlan } from "#node/functions/deploy-plan.function";
import { proveRunner } from "#node/functions/prove-runner.function";
import { readRunways } from "#node/functions/read-runways.function";
import { secretSyncPlan } from "#node/functions/secret-sync-plan.function";
import type { DeployRunways } from "#node/types/deploy-runways.type";
import type { EnvHome } from "#node/types/env-home.type";
import type { EnvReadInput } from "#node/types/env-read-input.type";

/** Each deployable member's declared rows needed in `environment`. */
function homesOf(root: string, runways: DeployRunways, environment: string): EnvHome[] {
  const plan = secretSyncPlan(environment, runways);
  return runways.members.flatMap(({ member, folder = "apps" }) => {
    const file = join(root, folder, member, "stackra.manifest.json");
    const manifest = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as {
          env?: readonly (EnvRow & { environments?: readonly string[] })[];
        })
      : {};
    const rows: EnvRow[] = (manifest.env ?? []).filter(
      (row) => row.environments === undefined || row.environments.includes(environment),
    );
    const entry = plan.find((candidate) => candidate.member === member);
    for (const name of entry?.names ?? [])
      if (!rows.some((row) => row.name === name)) rows.push({ name, required: true });
    return rows.length === 0 ? [] : [{ member, rows }];
  });
}

/**
 * Proves the CI job or runner, names the environment's scope and gives its homes.
 *
 * @throws RunwayUnresolvedError outside a proved CI job, or for an unknown environment.
 * @example
 * const { scope, homes } = await prepareEnvRead({ root, environment: "staging" });
 */
export async function prepareEnvRead(input: EnvReadInput): Promise<{
  readonly runways: DeployRunways;
  readonly scope: string | null;
  readonly homes: EnvHome[];
}> {
  const runways = readRunways(input.root);
  if (input.ci === false)
    throw new RunwayUnresolvedError(
      "environment values are read only in a CI job of the repository (proved by its GitHub OIDC token) or on a runner runway.yaml accepts (providers.runners); `runway env check` checks the names anywhere",
    );
  // `providers` is optional (a minimal app has none); the GitHub proof refuses a missing repository in one line, and a
  // runner (ADR 0523 amendment of 2026-12-09) must be accepted for this environment.
  if (input.ci === undefined)
    await proveRunner({ providers: runways.root.providers, touches: input.environment });
  if (runways.root.environments?.[input.environment] === undefined)
    throw new RunwayUnresolvedError(`runway.yaml has no environment ${input.environment}`);
  return {
    runways,
    scope: deployPlan(input.environment, runways).secretScope,
    homes: homesOf(input.root, runways, input.environment),
  };
}
