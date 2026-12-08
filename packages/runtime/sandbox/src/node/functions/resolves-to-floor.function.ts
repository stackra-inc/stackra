/**
 * Stackra file contract:
 * Purpose: `resolvesToFloor(host, floorHosts)`, the egress proxy's DNS check: whether any address a host name resolves
 *          to is on the platform floor, so a public name pointed at a private or metadata address (DNS rebinding) is
 *          refused before the gateway connects. Answers the first address that passed, for a tunnel to connect to
 *          exactly what was checked.
 * Boundary: node only (`node:dns`). An IP literal is checked as it is. A name that does not resolve is refused as
 *           `floor` too: the gateway sends nothing it could not check.
 * Runtime: node
 * Governing contract: ADR 0543 (decision 4: the floor).
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { isFloorHost } from "#core/functions/is-floor-host.function";

/**
 * Whether `host` resolves to a floor address, and the address to connect to when it does not.
 *
 * @example
 * await resolvesToFloor("metadata.example", []); // { floor: true }
 * await resolvesToFloor("api.github.com", []); // { floor: false, address: "140.82.121.6" }
 */
export async function resolvesToFloor(
  host: string,
  floorHosts: readonly string[],
): Promise<{ readonly floor: boolean; readonly address?: string }> {
  if (isIP(host) !== 0)
    return isFloorHost(host, floorHosts) ? { floor: true } : { floor: false, address: host };
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    return { floor: true };
  }
  if (addresses.length === 0 || addresses.some(({ address }) => isFloorHost(address, floorHosts)))
    return { floor: true };
  return { floor: false, address: addresses[0]?.address ?? host };
}
