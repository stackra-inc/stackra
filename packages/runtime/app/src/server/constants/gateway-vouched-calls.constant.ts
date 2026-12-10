/**
 * Stackra file contract:
 * Purpose: `GATEWAY_VOUCHED_CALLS`, the caller a product's API gateway vouches for on each request, recorded by
 *          `EdgeHeaderGuard` only after the gateway's signature, its age and its nonce verified, and read by
 *          `serveGuardedCall` to run the call as that caller without verifying the credential again (STA-3827).
 * Boundary: keyed by the very `Request` the guards checked, so nothing outside the guard can vouch for a caller and the
 *           entry goes with the request; a raw `x-stackra-gateway-actor` header is never read in its place. No entry:
 *           the request did not come through a verifying gateway, and the credential is verified in the service.
 * Runtime: node
 * Governing contract: ADR 0209 (amendment of 2026-12-09); ADR 0437 (the guard records, the call reads); STA-3827.
 */
import type { GatewayVouchedCall } from "#server/types/gateway-vouched-call.type";

/** The gateway-verified caller of each checked request. */
export const GATEWAY_VOUCHED_CALLS = new WeakMap<Request, GatewayVouchedCall>();
