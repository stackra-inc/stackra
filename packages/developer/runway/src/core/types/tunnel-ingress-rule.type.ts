/**
 * Stackra file contract:
 * Purpose: `TunnelIngressRule`, one ingress rule of a remotely managed Cloudflare Tunnel's configuration, in
 *          cloudflared's own keys: the public `hostname` (absent on the catch-all), an optional `path`, the origin
 *          `service` and its `originRequest` settings (STA-3856).
 * Boundary: type only. A rule Runway did not write may carry any `originRequest` setting; Runway copies it back
 *           unchanged.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */

/** One ingress rule. */
export interface TunnelIngressRule {
  /** The public hostname; absent on the catch-all rule. */
  readonly hostname?: string;

  /** A path regular expression the rule is limited to; Runway's rules have none. */
  readonly path?: string;

  /** The origin (`http://zitadel:8080`) or a status (`http_status:404`). */
  readonly service: string;

  /** The origin connection settings (`{ http2Origin: true }`). */
  readonly originRequest?: Readonly<Record<string, unknown>>;
}
