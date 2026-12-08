/**
 * Stackra file contract:
 * Purpose: `gatewayRoutesOf(settings)`, the services the product's API gateway reaches (STA-3827), in member order:
 *          every generated service member (a `service` block) at `/<key>`, or at the `mount` its
 *          `gateway.routes.<key>` entry gives; a member whose entry is `false` is left out, and so is every member
 *          while `gateway.enabled` is false. `/<key>` is also the default mount of a member in Workers for Platforms
 *          bundle mode (STA-3622), so the paths are the same whichever way the app ships.
 * Boundary: pure; reads the parsed target block. A route naming a member that is not a generated service is
 *           `checkWorkersGateway`'s refusal, so it is skipped here.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827; STA-3622.
 */
import type { CloudflareWorkersSettings } from "#core/types/cloudflare-workers-settings.type";
import type { GatewayRoute } from "#core/types/gateway-route.type";

/**
 * The gateway's routes; `[]` when it is off or no generated service is routed.
 *
 * @example
 * gatewayRoutesOf(settings); // [{ member: "billing", mount: "/billing" }, { member: "usage", mount: "/usage" }]
 */
export function gatewayRoutesOf(
  settings: Pick<CloudflareWorkersSettings, "gateway" | "members">,
): GatewayRoute[] {
  if (!settings.gateway.enabled) return [];
  return Object.entries(settings.members).flatMap(([member, entry]) => {
    if (entry.service === undefined) return [];
    const route = settings.gateway.routes[member];
    if (route === false) return [];
    return [{ member, mount: route?.mount ?? `/${member}` }];
  });
}
