/**
 * Stackra file contract:
 * Purpose: `EgressResponse`, what `EgressGateway.send` answers a request with: the upstream status, its headers by
 *          lower-case name and its body as bytes, so the HTTP proxy relays binary bodies unchanged and the code step's
 *          fetch proxy decodes them to text.
 * Boundary: a type only. The body is whole and never larger than `sandbox.egress.maxResponseBytes`.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4).
 */

/**
 * An upstream response.
 *
 * @example
 * const response: EgressResponse = { status: 200, headers: { "content-type": "text/plain" }, body: new Uint8Array() };
 */
export interface EgressResponse {
  /** The upstream status; a redirect comes back as it is, never followed. */
  readonly status: number;

  /** The response headers by lower-case name. */
  readonly headers: Readonly<Record<string, string>>;

  /** The whole response body as bytes; a larger one than `maxResponseBytes` is refused, never cut. */
  readonly body: Uint8Array;
}
