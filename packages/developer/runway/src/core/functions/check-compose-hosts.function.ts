/**
 * Stackra file contract:
 * Purpose: `checkComposeHosts(root)`, the check of the root runway's `targets.compose.hosts` (STA-3273): each entry is
 *          keyed by an environment the root declares. An environment with no entry runs on the Docker host the deploy
 *          runs on, so a misspelt key would quietly send that environment's services to the runner's own Docker
 *          instead of its host; `runway validate` fails it instead.
 * Boundary: pure; returns every failure instead of throwing, for `runway validate` to print with the file. Each entry's
 *           own shape is the schema's (`COMPOSE_HOST_SCHEMA`).
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (enforcement); ADR 0352 (decision 3); STA-3273.
 */
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/**
 * Every `targets.compose.hosts` key of `root` that names no environment; `[]` when each names one.
 *
 * @param root - the parsed root runway.
 * @example
 * checkComposeHosts(root);
 * // [{ path: "targets.compose.hosts.prod", message: "No environment prod in this runway: …" }]
 */
export function checkComposeHosts(root: RootRunway): RunwayIssue[] {
  const environments = Object.keys(root.environments);
  return Object.keys(root.targets?.compose?.hosts ?? {})
    .filter((name) => !environments.includes(name))
    .map((name) => ({
      path: `targets.compose.hosts.${name}`,
      message: `No environment ${name} in this runway: key each host by one of ${environments.join(", ")}; an environment with no host runs on the Docker host the deploy runs on`,
    }));
}
