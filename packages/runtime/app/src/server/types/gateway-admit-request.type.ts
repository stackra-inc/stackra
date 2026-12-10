/**
 * Stackra file contract:
 * Purpose: `GatewayAdmitRequest`, the body of a product API gateway's admission request to a service
 *          (`GATEWAY_CALL.admitRoute`, STA-3827): the credential headers to verify, when the route is not public, and
 *          the rate limits to take a token from.
 * Boundary: a type only; signed by the gateway (`GatewayHeader.Signature` over the body) and checked by
 *           `answerGatewayAdmit`, which never logs or echoes it.
 * Runtime: node
 * Governing contract: ADR 0209 (amendment of 2026-12-09); ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import type { CallCredentials } from "#server/types/call-credentials.type";
import type { GatewayAdmitLimit } from "#server/types/gateway-admit-limit.type";

/** What a gateway asks a service to admit. */
export interface GatewayAdmitRequest {
  /** The caller's credential headers; absent for a public route, which is never authenticated at the gateway. */
  readonly credentials?: CallCredentials;

  /** The rate limits of the call, all taken; absent or empty for none. */
  readonly limits?: readonly GatewayAdmitLimit[];
}
