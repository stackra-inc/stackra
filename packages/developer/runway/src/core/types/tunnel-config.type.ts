/**
 * Stackra file contract:
 * Purpose: `TunnelConfig`, a remotely managed Cloudflare Tunnel's configuration as the `TunnelConfigs` port reads and
 *          writes it (STA-3856): who manages it (`source`: `cloudflare` for a remote configuration, `local` for a
 *          config.yml on the host), and the configuration itself, whose `ingress` rules Runway edits.
 * Boundary: type only. Every key of `config` other than `ingress` (`originRequest`, `warp-routing`) is written back
 *           exactly as it was read.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { TunnelIngressRule } from "#core/types/tunnel-ingress-rule.type";

/** A tunnel's configuration. */
export interface TunnelConfig {
  /** `cloudflare` (remotely managed; Runway may edit it) or `local` (a config.yml on the host; Runway refuses). */
  readonly source: string;

  /** The configuration; `ingress` is the part Runway edits. */
  readonly config: {
    readonly ingress?: readonly TunnelIngressRule[];
    readonly [key: string]: unknown;
  };
}
