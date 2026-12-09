/**
 * Stackra file contract:
 * Purpose: `ComposeIngressRule`, one tunnel route a Compose stack needs (STA-3856 gap G1): the public host name, the
 *          origin the tunnel connector reaches on the host's tunnel network, and whether that origin speaks HTTP/2.
 * Boundary: type only; names and addresses, no credential. The `TunnelIngress` port takes it.
 * Runtime: isomorphic
 * Governing contract: STA-3856; the ops host's tunnel (remotely managed ingress, platform hosts/ops).
 */

/** One tunnel route. */
export type ComposeIngressRule = {
  /** The public host name, `{environment}` already replaced (`id.staging.figentra.com`). */
  readonly hostname: string;
  /** The origin on the host's tunnel network (`http://zitadel-staging:8080`). */
  readonly service: string;
  /** True when the tunnel must speak HTTP/2 to the origin (`originRequest.http2Origin`). */
  readonly http2Origin: boolean;
};
