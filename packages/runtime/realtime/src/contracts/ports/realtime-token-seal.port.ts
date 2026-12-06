/**
 * Stackra file contract:
 * Purpose: `RealtimeTokenSeal`, the port that decides where a subscribe or room token's claims live: `process` keeps
 *          them in the issuing process (`RealtimeHub` and `RealtimeRooms` hold a one-time map, the engine default),
 *          `hmac` seals them into the token itself with the `REALTIME_TOKEN_KEY` secret, so an instance that did not
 *          issue it (a Workers isolate, a Durable Object) can open and verify it.
 * Boundary: `realtime.tokenSeal` selects the driver. Both methods are synchronous, because `issueToken` is. `open`
 *           checks integrity and shape only: the caller checks `expiresAt` against its clock and redeems `id` once. A
 *           driver never logs a token or its key.
 * Runtime: isomorphic
 * Governing contract: ADR 0225 (decision 1: one-time, short-lived tokens); ADR 0542 (decision 4); ADR 0263 (ports
 *                     resolve by type).
 */
import { Port } from "@stackra/contracts";

import type { RealtimeTokenClaims } from "#contracts/types/realtime-token-claims.type";

/**
 * Seals and opens realtime tokens.
 *
 * @example
 * export class ProcessRealtimeTokenSealDriver extends Driver(RealtimeTokenSeal) {
 *   seal(): undefined { return undefined; }
 *   open(): undefined { return undefined; }
 * }
 */
export abstract class RealtimeTokenSeal extends Port {
  /** Type-only port key, so `DriverName<RealtimeTokenSeal>` narrows to this port's drivers. */
  declare readonly "~key": "realtime.RealtimeTokenSeal";

  /**
   * Seals `claims` into a token any holder of the key can open.
   *
   * @returns the token; `undefined` when this driver keeps tokens in the issuing process instead.
   */
  abstract seal(claims: RealtimeTokenClaims): string | undefined;

  /**
   * Opens a token this driver sealed.
   *
   * @returns its claims; `undefined` when it was not sealed by this driver's key, was altered, or is malformed.
   */
  abstract open(token: string): RealtimeTokenClaims | undefined;
}
