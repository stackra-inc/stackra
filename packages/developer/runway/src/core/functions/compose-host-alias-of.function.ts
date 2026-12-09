/**
 * Stackra file contract:
 * Purpose: `composeHostAliasOf(host)`, the name a Compose deploy files its host's pinned public key under in the
 *          known-hosts file it writes, and asks SSH to check the host against (`HostKeyAlias`, STA-3273): one per
 *          environment, so two environments that share a host each check the key their own runway entry pins.
 * Boundary: pure; a name only.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); STA-3273.
 */
import type { ComposeHost } from "#core/types/compose-host.type";

/**
 * The known-hosts alias of the key `host` pins.
 *
 * @example
 * composeHostAliasOf({ environment: "production" }); // "stackra-compose-production"
 */
export function composeHostAliasOf(host: Pick<ComposeHost, "environment">): string {
  return `stackra-compose-${host.environment}`;
}
