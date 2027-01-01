/**
 * Stackra file contract:
 * Purpose: the `TunnelConfigs` port: a remotely managed Cloudflare Tunnel's configuration, read whole and written whole
 *          (STA-3856), so `runway dns` can add, replace or remove the ingress rule of each hostname it owns and keep
 *          every other rule and setting as it was.
 * Boundary: an abstract class that is its own token. Cloudflare's API replaces the whole configuration on a write, so
 *           a caller always writes back what it read with only its own rules changed (`planDns` does). Drivers:
 *           `cloudflare-api` and `memory` in `@stackra/runway/node`; agents and tests never point the real one at an
 *           account (ADR 0352 decision 6).
 * Runtime: isomorphic
 * Governing contract: STA-3856; ADR 0263 (ports and drivers); ADR 0352 (decision 6).
 */
import { Port } from "@stackra/contracts";

import type { TunnelConfig } from "#core/types/tunnel-config.type";

/** The port that reads and writes a tunnel's remote configuration. */
export abstract class TunnelConfigs extends Port {
  /** The driver's name (`cloudflare-api`, `memory`). */
  abstract readonly driver: string;

  /** The configuration of tunnel `tunnelId` in account `accountId`. */
  abstract read(accountId: string, tunnelId: string): Promise<TunnelConfig>;

  /** Replaces the tunnel's configuration with `config`. */
  abstract write(
    accountId: string,
    tunnelId: string,
    config: TunnelConfig["config"],
  ): Promise<void>;
}
