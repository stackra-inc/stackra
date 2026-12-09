/**
 * Stackra file contract:
 * Purpose: `DnsRecord`, one DNS record as `runway dns` (STA-3856) reads and writes it through the `DnsRecords` port:
 *          its zone, its Cloudflare id once it exists, name, type, content, whether it is proxied, and its comment
 *          (where Runway's `managed-by` mark lives).
 * Boundary: type only; host names and targets, never a credential.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */

/** One DNS record. */
export interface DnsRecord {
  /** The Cloudflare zone id the record lives in. */
  readonly zoneId: string;

  /** The record's Cloudflare id; absent on a record still to be created. */
  readonly id?: string;

  /** The full host name (`id.staging.figentra.com`). */
  readonly name: string;

  /** The record type (`CNAME`, `A`, `AAAA`, …). */
  readonly type: string;

  /** The record's content as Cloudflare stores it (`<tunnel id>.cfargotunnel.com`). */
  readonly content: string;

  /** Whether Cloudflare proxies it. */
  readonly proxied: boolean;

  /** The record's comment; Runway's mark is written here. */
  readonly comment?: string;
}
