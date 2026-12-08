/**
 * Stackra file contract:
 * Purpose: `EgressRequest`, one outbound request the egress gateway is asked to send: its absolute URL, method,
 *          headers and body, from a code step's fetch or from a container sandbox through the HTTP proxy.
 * Boundary: a type only. The body is bytes or text; headers are as the sandbox sent them, and the gateway drops the
 *           hop-by-hop and proxy ones and sets a policy credential over the sandbox's own.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4).
 */

/**
 * An outbound request.
 *
 * @example
 * const request: EgressRequest = { url: "https://registry.npmjs.org/react", method: "GET", headers: {} };
 */
export interface EgressRequest {
  /** The absolute URL. */
  readonly url: string;

  /** The method, upper case. */
  readonly method: string;

  /** The request headers by name. */
  readonly headers: Readonly<Record<string, string>>;

  /** The body, when there is one. */
  readonly body?: Uint8Array | string;
}
