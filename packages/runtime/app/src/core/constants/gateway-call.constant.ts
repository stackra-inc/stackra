/**
 * Stackra file contract:
 * Purpose: `GATEWAY_CALL`, the fixed names of the contract between a product's API gateway Worker and its services
 *          (STA-3827): the internal route the gateway asks one service to admit a call on (verify its credential with
 *          the service's own `CallAuthenticator` and take its rate-limit tokens from the bound `RateLimitStore`), the
 *          label of each signed message, how old a signature may be, and the largest admission body a service reads.
 * Boundary: data only. The route sits under `/-`, which the gateway answers itself and never routes to a service, so no
 *           caller can reach it through the gateway; on a `public: true` service it is still reachable, which is why
 *           every admission is signed. The gateway module gen writes spells the same values; the gen tests pin them.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (amendment of 2026-12-09); ADR 0542 (amendment of 2026-12-09); ADR 0437 (decision 4:
 *                     the signing keys and the 60-second window); STA-3827.
 */

/** The gateway-to-service contract's fixed values. */
export const GATEWAY_CALL = Object.freeze({
  /** The internal route (POST) a service admits a gateway call on. */
  admitRoute: "/-/gateway/admit",
  /** The first line of each signed message: which scheme and message the MAC is over. */
  labels: Object.freeze({
    /** A forwarded call's verified caller (`GatewayHeader.Actor`). */
    actor: "stackra-gateway-actor-v1",
    /** The gateway's admission request to a service. */
    admit: "stackra-gateway-admit-v1",
  }),
  /** How old a gateway signature may be, in seconds, either side of now (the edge guard's window, ADR 0437). */
  maxAgeSeconds: 60,
  /** The largest admission body a service reads, in bytes: credentials and a few limits, never a call's body. */
  maxAdmitBytes: 16_384,
} as const);
