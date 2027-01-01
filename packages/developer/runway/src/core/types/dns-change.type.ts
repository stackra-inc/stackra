/**
 * Stackra file contract:
 * Purpose: `DnsChange`, one line of a `runway dns` plan (STA-3856): what happens (`kind`) to which part (`subject`: the
 *          hostname's DNS record or its tunnel ingress rule), for which hostname and tunnel, the line a person reads
 *          (`detail`), and for a record change what `apply` writes (`record`, with `recordId` for an update, adopt or
 *          delete).
 * Boundary: type only; names, targets and ids, never a credential.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { DnsChangeKind } from "#core/enums/dns-change-kind.enum";
import type { DnsRecord } from "#core/types/dns-record.type";

/** One plan line. */
export interface DnsChange {
  /** What happens. */
  readonly kind: DnsChangeKind;

  /** The DNS record of the hostname, or its ingress rule in the tunnel's configuration. */
  readonly subject: "record" | "ingress";

  /** The hostname. */
  readonly hostname: string;

  /** The tunnel's name (or its id, for a record of a tunnel the runway no longer declares). */
  readonly tunnel: string;

  /** The line a person reads, exact enough to type the change in by hand. */
  readonly detail: string;

  /** For a record: the record `apply` writes (create, adopt, update) or removes (delete). */
  readonly record?: DnsRecord;

  /** For a record that exists: its Cloudflare id. */
  readonly recordId?: string;
}
