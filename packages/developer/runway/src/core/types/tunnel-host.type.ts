/**
 * Stackra file contract:
 * Purpose: `TunnelHost`, one hostname a root runway routes through a Cloudflare Tunnel in one environment, as
 *          `tunnelHostsOf` reads it from `providers.cloudflare.tunnels` (STA-3856): the hostname, its zone (name and
 *          id when the runway states a plain one), the tunnel's name and id, the account, the origin `service` and the
 *          `originRequest` settings of its ingress rule.
 * Boundary: type only; names and ids, never a credential. `zoneId` and `accountId` are absent when the runway gives
 *           them as `ref:` values; the run resolves them (the zone by name through the API, the account from
 *           `CLOUDFLARE_ACCOUNT_ID`).
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */

/** One tunnel hostname of an environment. */
export interface TunnelHost {
  /** The public host name (`id.staging.figentra.com`). */
  readonly hostname: string;

  /** The declared zone it sits under (`figentra.com`). */
  readonly zone: string;

  /** The zone's id when the runway states a plain one. */
  readonly zoneId?: string;

  /** The tunnel's key under `providers.cloudflare.tunnels` (`ops-figentra`). */
  readonly tunnel: string;

  /** The tunnel's id. */
  readonly tunnelId: string;

  /** `providers.cloudflare.accountId` when it is a plain id. */
  readonly accountId?: string;

  /** The origin the ingress rule forwards to. */
  readonly service: string;

  /** The ingress rule's origin settings, when declared. */
  readonly originRequest?: Readonly<Record<string, unknown>>;
}
