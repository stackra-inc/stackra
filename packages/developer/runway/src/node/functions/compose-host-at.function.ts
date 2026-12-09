/**
 * Stackra file contract:
 * Purpose: `composeHostAt(root, environment)`, where one environment of the repository at `root` runs its Compose group
 *          (STA-3273): the Docker host the root runway names for it under `targets.compose.hosts` (`composeHostOf`, with
 *          Runway's defaults), or none, when it runs on the Docker host the command runs on; and the repository root and
 *          project its folders on that host are named for (`<directory>/<project>/<env>/`).
 * Boundary: reads the runway files (`readRunways`), never a secret, and reaches no host. Throws `RunwayInvalidError`
 *           for a host entry that breaks the schema.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); ADR 0296; STA-3273.
 */
import { composeHostOf } from "#core/functions/compose-host-of.function";
import type { ComposeHost } from "#core/types/compose-host.type";
import { readRunways } from "#node/functions/read-runways.function";

/**
 * The environment's host, if the runway names one, and the local side of its folders.
 *
 * @param root - the absolute repository root.
 * @param environment - the environment to deploy.
 * @throws RunwayInvalidError when the environment's host entry breaks the schema.
 * @example
 * composeHostAt("/work/acme", "production");
 * // { host: { address: "203.0.113.10", user: "deploy", … }, local: { root: "/work/acme", project: "acme" } }
 */
export function composeHostAt(
  root: string,
  environment: string,
): {
  readonly host: ComposeHost | undefined;
  readonly local: { readonly root: string; readonly project: string };
} {
  const runways = readRunways(root);
  return {
    host: composeHostOf(runways.root.targets?.["compose"] ?? {}, environment),
    // The project `readComposeContext` names the group for, so the host's folders and the Compose project agree.
    local: { root, project: runways.root.project ?? "stackra" },
  };
}
