/**
 * Stackra file contract:
 * Purpose: `composeSshArgumentsOf(host, knownHostsFile)`, the SSH options and destination of every call a Compose
 *          deploy makes to its host (STA-3273): no configuration file (`-F none`, so neither the user's nor the
 *          system's `ssh_config` can change the host, the user or a check), batch mode (never a prompt), strict host
 *          key checking against the one key the runway pins (`hostKey`, written to `knownHostsFile` under the alias
 *          `composeHostAliasOf` names, so no other known-hosts file can stand in for it), the connect and keep-alive
 *          times of `COMPOSE_SSH`, errors only, and the port; then `<user>@<address>`.
 * Boundary: pure; arguments only, used by every SSH call `openComposeHost` makes. No credential is an argument: the
 *           private key is the deploy job's SSH agent's (or the operator's own). Throws `RunwayUnresolvedError` for a
 *           known-hosts path SSH would split (a space).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); ADR 0173 (no secret is an argument); STA-3273.
 */
import { COMPOSE_SSH } from "#core/constants/compose-ssh.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeHostAliasOf } from "#core/functions/compose-host-alias-of.function";
import type { ComposeHost } from "#core/types/compose-host.type";

/**
 * The options and destination of an SSH call to `host`, in that order.
 *
 * @param host - the environment's host (`composeHostOf`).
 * @param knownHostsFile - the file that holds the alias and the pinned key (`<alias> <type> <base64>`).
 * @throws RunwayUnresolvedError when `knownHostsFile` holds a space.
 * @example
 * composeSshArgumentsOf(host, "/tmp/stackra-ssh-1a2b/known_hosts").at(-1); // "deploy@203.0.113.10"
 */
export function composeSshArgumentsOf(host: ComposeHost, knownHostsFile: string): string[] {
  // SSH splits a known-hosts option at whitespace, so such a path would name two files.
  if (/\s/.test(knownHostsFile))
    throw new RunwayUnresolvedError(
      `the known-hosts file ${knownHostsFile} has a space in its path, which SSH would split: set TMPDIR to a folder without one`,
    );
  return [
    "-F",
    "none",
    "-o",
    "BatchMode=yes",
    "-o",
    "StrictHostKeyChecking=yes",
    "-o",
    `UserKnownHostsFile=${knownHostsFile}`,
    "-o",
    "GlobalKnownHostsFile=/dev/null",
    "-o",
    `HostKeyAlias=${composeHostAliasOf(host)}`,
    "-o",
    `ConnectTimeout=${COMPOSE_SSH.connectTimeoutSeconds}`,
    "-o",
    `ServerAliveInterval=${COMPOSE_SSH.serverAliveSeconds}`,
    "-o",
    "LogLevel=ERROR",
    "-p",
    String(host.port),
    `${host.user}@${host.address}`,
  ];
}
