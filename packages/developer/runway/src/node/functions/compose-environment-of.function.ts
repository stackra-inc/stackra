/**
 * Stackra file contract:
 * Purpose: `composeEnvironmentOf(runways, environment)`, the root runway's block of an environment that ships its
 *          services to `compose` (loop 1 step 10, STA-3273): the one check every Compose step makes before it acts,
 *          shared by `readComposeContext` and the build-folder export (`composeExport`), which runs before any build
 *          facts exist.
 * Boundary: pure over the runways `readRunways` read (the root resolved with Runway's defaults and the hosting preset).
 *           Throws `RunwayUnresolvedError` when the environment is not in the root runway or ships its services
 *           elsewhere.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A42; ADR 0296; STA-3273.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeEnvironmentBlock } from "#node/types/compose-environment-block.type";
import type { DeployRunways } from "#node/types/deploy-runways.type";

/**
 * The block of `environment`, checked to ship its services to `compose`.
 *
 * @throws RunwayUnresolvedError when the environment is missing or does not ship to compose.
 * @example
 * composeEnvironmentOf(readRunways(root), "production").infra?.gateway?.port; // 18080
 */
export function composeEnvironmentOf(
  runways: DeployRunways,
  environment: string,
): ComposeEnvironmentBlock {
  const block = runways.root.environments?.[environment] as ComposeEnvironmentBlock | undefined;
  if (block === undefined)
    throw new RunwayUnresolvedError(
      `runway.yaml has no environment ${environment}; name one the root runway has (\`stackra runway show --resolved\`)`,
    );
  const destination = block.destinations?.["services"];
  if (destination !== "compose")
    throw new RunwayUnresolvedError(
      `${environment} ships its services to ${destination ?? "nowhere"}, not compose; set \`hosting: compose\` or environments.${environment}.destinations.services: compose`,
    );
  return block;
}
