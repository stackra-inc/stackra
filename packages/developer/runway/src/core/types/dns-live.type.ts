/**
 * Stackra file contract:
 * Purpose: `DnsLive`, what `runway dns` read from Cloudflare before planning (STA-3856): the records at each declared
 *          hostname, every record in the declared zones that carries a Runway mark (to find the ones a runway stopped
 *          declaring), and the configuration of each tunnel involved, by tunnel id.
 * Boundary: type only; names, targets and ids, never a credential.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { DnsRecord } from "#core/types/dns-record.type";
import type { TunnelConfig } from "#core/types/tunnel-config.type";

/** The live state `planDns` diffs against. */
export interface DnsLive {
  /** The records at each declared hostname (every type). */
  readonly records: ReadonlyMap<string, readonly DnsRecord[]>;

  /** The records of the declared zones whose comment carries a Runway mark. */
  readonly marked: readonly DnsRecord[];

  /** Each tunnel's configuration, by tunnel id. */
  readonly tunnels: ReadonlyMap<string, TunnelConfig>;

  /** The account the tunnels live in. */
  readonly accountId: string;
}
