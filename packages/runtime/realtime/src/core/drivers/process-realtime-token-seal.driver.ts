/**
 * Stackra file contract:
 * Purpose: the `process` driver of the `RealtimeTokenSeal` port, the default: it seals nothing, so `RealtimeHub` and
 *          `RealtimeRooms` keep each token's claims in their own one-time map, as the engine target always has.
 * Boundary: holds no key and no state. A token issued with it can be redeemed only by the process that issued it,
 *           which is why the Workers target selects `hmac` (`realtime.tokenSeal: hmac`) instead.
 * Runtime: isomorphic
 * Governing contract: ADR 0225 (decision 1); ADR 0542 (decision 4).
 */
import { Driver } from "@stackra/container";

import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";

/**
 * Leaves tokens in the issuing process.
 *
 * @example
 * new RealtimeHub(config, new ProcessRealtimeTokenSealDriver());
 */
export class ProcessRealtimeTokenSealDriver extends Driver(RealtimeTokenSeal, {
  testDefault: true,
}) {
  /** Seals nothing: the issuer keeps the claims. */
  seal(): undefined {
    return undefined;
  }

  /** Opens nothing: no token carries claims. */
  open(): undefined {
    return undefined;
  }
}
