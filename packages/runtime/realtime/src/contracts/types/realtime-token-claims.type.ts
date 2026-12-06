/**
 * Stackra file contract:
 * Purpose: `RealtimeTokenClaims`, what a sealed subscribe or room token carries: for a channel token the verified
 *          session; for a room token the session, the document and whether it may publish updates; for both the
 *          token's unique id (redeemed once) and its expiry.
 * Boundary: a type only. The server builds it from what its authenticated endpoint checked, never from the client,
 *           and a `RealtimeTokenSeal` driver seals it so any instance (a Workers isolate, a Durable Object) can open it
 *           without the issuing process. A room grant's `recheckEdit` is a function and cannot travel in a token:
 *           `mayEdit` then holds until the token's lifetime ends, as the grant type documents for an absent re-check.
 * Runtime: isomorphic
 * Governing contract: ADR 0225 (decision 1); ADR 0346 (decisions 3 and 4); ADR 0542 (decision 4).
 */
import type { RealtimeSession } from "#contracts/types/realtime-session.type";

/** The fields every sealed token carries. */
interface SealedToken {
  /** The token's unique id; a token is redeemed once. */
  readonly id: string;

  /** Epoch milliseconds when the token, and any connection it opened, ends. */
  readonly expiresAt: number;

  /** The verified caller. */
  readonly session: RealtimeSession;
}

/** A sealed token's claims: a refresh channel subscription, or a document room membership. */
export type RealtimeTokenClaims =
  | (SealedToken & { readonly kind: "channel" })
  | (SealedToken & {
      readonly kind: "room";
      /** The public id of the document whose room it joins (`pag_…`). */
      readonly document: string;
      /** Whether the member may publish `update` messages. */
      readonly mayEdit: boolean;
    });
