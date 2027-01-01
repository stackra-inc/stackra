/**
 * Stackra file contract:
 * Purpose: `GatewaySignatureInput`, what one signature of a product's API gateway (STA-3827) covers: which message it
 *          is (`label`: a forwarded call's verified caller, or the gateway's admission request), when and with which
 *          one-time nonce it was signed, the method and path (with the query) the service receives, and the payload
 *          (the `GatewayHeader.Actor` value of a forwarded call, or the admission request's body).
 * Boundary: a type only. The bytes are fixed by `signGatewayMessage`; the gateway module gen writes signs the same
 *           fields in the same order.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (amendment of 2026-12-09); ADR 0437 (decision 4); STA-3827.
 */

/** What one gateway signature covers. */
export interface GatewaySignatureInput {
  /** The scheme and message (`GATEWAY_CALL.labels`), so a caller envelope and an admission never share a MAC. */
  readonly label: string;

  /** When the gateway signed, Unix seconds; the service refuses one outside its allowed age. */
  readonly timestamp: number;

  /** The one-time value of this signature, claimed by the service. */
  readonly nonce: string;

  /** The HTTP method, upper case. */
  readonly method: string;

  /** The path and query the service receives (after the gateway stripped the mount). */
  readonly path: string;

  /** The `GatewayHeader.Actor` value of a forwarded call, or the body of an admission request. */
  readonly payload: string;
}
