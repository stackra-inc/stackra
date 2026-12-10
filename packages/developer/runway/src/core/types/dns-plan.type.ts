/**
 * Stackra file contract:
 * Purpose: `DnsPlan`, what `planDns` answers for one environment (STA-3856): the mark Runway writes, every plan line
 *          in order (per hostname, its record then its ingress rule; then the removals), and for each tunnel whose
 *          ingress rules change, the whole configuration `apply` writes back.
 * Boundary: type only; names, targets and ids, never a credential.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { DnsChange } from "#core/types/dns-change.type";
import type { TunnelConfig } from "#core/types/tunnel-config.type";

/** One environment's DNS plan. */
export interface DnsPlan {
  /** The environment planned. */
  readonly environment: string;

  /** The mark Runway writes on its records (`managed-by: runway figentra/staging`). */
  readonly mark: string;

  /** Every line, in order. */
  readonly changes: readonly DnsChange[];

  /** The configurations to write, one per tunnel whose ingress rules change, with the account each lives in. */
  readonly tunnels: readonly {
    readonly tunnel: string;
    readonly tunnelId: string;
    readonly accountId: string;
    readonly config: TunnelConfig["config"];
  }[];
}
