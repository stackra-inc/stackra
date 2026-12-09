/**
 * Stackra file contract:
 * Purpose: `MemoryTunnelConfigsDriver`, the `memory` driver of the `TunnelConfigs` port (STA-3856): tunnel
 *          configurations in a map by tunnel id, for unit tests and dry runs, recording every write.
 * Boundary: no network, no credential. An unknown tunnel reads as an empty remotely managed configuration, as a new
 *           tunnel does on Cloudflare.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0263.
 */
import { Driver } from "@stackra/container";

import { TunnelConfigs } from "#core/ports/tunnel-configs.port";
import type { TunnelConfig } from "#core/types/tunnel-config.type";

/**
 * Tunnel configurations in memory.
 *
 * @example
 * const tunnels = new MemoryTunnelConfigsDriver();
 * tunnels.configs.set("61de…", { source: "cloudflare", config: { ingress: [{ service: "http_status:404" }] } });
 */
export class MemoryTunnelConfigsDriver extends Driver(TunnelConfigs) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** Each tunnel's configuration, by tunnel id. */
  readonly configs = new Map<string, TunnelConfig>();

  /** Every write, in order (`write 61de…`). */
  readonly calls: string[] = [];

  /** The tunnel's configuration. */
  override async read(_accountId: string, tunnelId: string): Promise<TunnelConfig> {
    return this.configs.get(tunnelId) ?? { source: "cloudflare", config: {} };
  }

  /** Replaces the tunnel's configuration. */
  override async write(
    _accountId: string,
    tunnelId: string,
    config: TunnelConfig["config"],
  ): Promise<void> {
    this.calls.push(`write ${tunnelId}`);
    this.configs.set(tunnelId, { source: "cloudflare", config });
  }
}
