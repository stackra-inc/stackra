/**
 * Stackra file contract:
 * Purpose: `composeHostOf(settings, environment)`, the Docker host an environment's services ship to over SSH
 *          (STA-3273): its entry under the root runway's `targets.compose.hosts`, checked against
 *          `COMPOSE_HOST_SCHEMA`, with Runway's defaults applied (`COMPOSE_SSH`: port 22, the folder `/srv/stackra`)
 *          and the host key's comment dropped. No entry means the environment runs on the Docker host the command
 *          runs on, as before.
 * Boundary: pure over the target's settings (`DeployTarget.settings`, the root's `targets.compose`). Throws
 *           `RunwayInvalidError` naming each path of an entry that breaks the schema; reads no file and reaches no host.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3: a provider parses its own settings); ADR 0296; ADR 0173; STA-3273.
 */
import { COMPOSE_HOST_SCHEMA } from "#core/constants/compose-host-schema.constant";
import { COMPOSE_SSH } from "#core/constants/compose-ssh.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { ComposeHost } from "#core/types/compose-host.type";

/**
 * The host of `environment`, or undefined when the runway names none for it.
 *
 * @param settings - the root runway's `targets.compose` block.
 * @param environment - the environment to deploy.
 * @throws RunwayInvalidError when the hosts block, or the environment's entry, breaks the schema.
 * @example
 * composeHostOf({ hosts: { production: { address: "203.0.113.10", user: "deploy", hostKey: "ssh-ed25519 AAAA…" } } }, "production");
 * // { environment: "production", address: "203.0.113.10", user: "deploy", port: 22, hostKey: "ssh-ed25519 AAAA…", directory: "/srv/stackra" }
 */
export function composeHostOf(
  settings: Readonly<Record<string, unknown>>,
  environment: string,
): ComposeHost | undefined {
  const hosts = settings["hosts"];
  if (hosts === undefined) return undefined;
  if (typeof hosts !== "object" || hosts === null || Array.isArray(hosts))
    throw new RunwayInvalidError("runway.yaml", [
      { path: "targets.compose.hosts", message: "Expected a map of environment to host" },
    ]);
  const entry = (hosts as Readonly<Record<string, unknown>>)[environment];
  if (entry === undefined) return undefined;
  const parsed = COMPOSE_HOST_SCHEMA.safeParse(entry);
  if (!parsed.success)
    throw new RunwayInvalidError(
      "runway.yaml",
      parsed.error.issues.map((issue) => ({
        path: ["targets.compose.hosts", environment, ...issue.path.map(String)].join("."),
        message: issue.message,
      })),
    );
  const { address, user, port, hostKey, directory } = parsed.data;
  // The comment of a `.pub` line names its maker, not the key: only the type and the body go to the known-hosts file.
  const [type = "", body = ""] = hostKey.split(" ");
  return {
    environment,
    address,
    user,
    port: port ?? COMPOSE_SSH.port,
    hostKey: `${type} ${body}`,
    directory: directory ?? COMPOSE_SSH.directory,
  };
}
