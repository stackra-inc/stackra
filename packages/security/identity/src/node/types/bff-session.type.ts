/**
 * Stackra file contract:
 * Purpose: `BffSession`, a verified BFF session: the signed-in user and the provider session id (`sid`) sign-out ends.
 * Boundary: a type only; what the session cookie seals and what a native one-time code hands over. No token.
 * Runtime: node
 * Governing contract: ADR 0206 (decision 8); STA-3684.
 */
import type { SessionUser } from "#contracts/index";

/** The signed-in user and the provider session id. */
export interface BffSession {
  /** The signed-in user. */
  readonly user: SessionUser;

  /** The provider session id. */
  readonly sid: string;
}
