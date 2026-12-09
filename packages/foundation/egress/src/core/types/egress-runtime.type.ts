/**
 * Stackra file contract:
 * Purpose: `EgressRuntime`, how the egress guard reaches the network on one platform: a resolver that answers a host
 *          name's addresses, and a connect function that sends one request, to the checked address when it can.
 * Boundary: a type only. On Node the resolver is the system resolver and `connect` pins the socket to the checked
 *           address (SNI and Host stay the name); on Workers the resolver is DNS over HTTPS and `connect` is the
 *           platform fetch, which cannot be pinned; in a browser or on Hermes there is no resolver. `connect` never
 *           follows a redirect: `egressFetch` does, checking each hop. Tests pass a fake (`@stackra/egress/testing`).
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decisions 2 and 4).
 */
import type { EgressAddress } from "#core/types/egress-address.type";

/** The network access of one platform. */
export interface EgressRuntime {
  /** `node`, `workers`, `fetch` (no resolver) or a test's own name. */
  readonly name: string;

  /**
   * The addresses `host` resolves to; absent where the platform cannot resolve (a browser, Hermes).
   *
   * @throws when the name does not resolve.
   */
  readonly resolve?: (host: string) => Promise<readonly EgressAddress[]>;

  /**
   * Sends `request` once, never following a redirect, to `address` when given and the platform can pin a socket.
   *
   * @throws the platform's network error, or the request signal's reason when it aborted.
   */
  readonly connect: (request: Request, address: EgressAddress | undefined) => Promise<Response>;
}
