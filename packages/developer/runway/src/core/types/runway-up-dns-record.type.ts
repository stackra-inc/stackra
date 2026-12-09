/**
 * Stackra file contract:
 * Purpose: `RunwayUpDnsRecord`, one DNS record the DNS stage of `runway up` (STA-3856) plans for the owner: a Workers
 *          Custom Domain of the API gateway or of a public Worker (created by the deploy once the owner agrees), or a
 *          proxied CNAME of a host service's tunnel hostname (from the compose stage, G1).
 * Boundary: type only; host names and targets, never a credential. Agents plan DNS and never apply it.
 * Runtime: isomorphic
 * Governing contract: STA-3856; owner rule: DNS changes are owner-only, even through OpenTofu.
 */

/** One planned record. */
export interface RunwayUpDnsRecord {
  /** `CNAME` for a tunnel hostname, `WORKER` for a Workers Custom Domain. */
  readonly type: "CNAME" | "WORKER";

  /** The host name (`api.os.staging.figentra.com`). */
  readonly name: string;

  /** What it points at: the tunnel (`<tunnel-id>.cfargotunnel.com`) or the Worker's name (`os-gateway-staging`). */
  readonly target: string;

  /** Whether the record is proxied by Cloudflare; Workers Custom Domains always are. */
  readonly proxied: boolean;

  /** Where the record comes from (`gateway`, `member billing`, `compose zitadel`). */
  readonly source: string;
}
