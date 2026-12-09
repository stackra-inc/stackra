/**
 * Stackra file contract:
 * Purpose: `GatewayVouchedCall`, the caller a product's API gateway verified once and vouches for on a call it forwards
 *          (STA-3827): the actor its admission answered and, for an API key, the key's call options. It travels as the
 *          base64url JSON of this shape in `GatewayHeader.Actor`, signed, and `serveGuardedCall` runs the call as it
 *          instead of verifying the credential again.
 * Boundary: a type only; public ids and kinds, never a token or a key's text.
 * Runtime: node
 * Governing contract: ADR 0209 (amendment of 2026-12-09); ADR 0098 (the actor from the credential); STA-3827.
 */
import type { Actor } from "@stackra/contracts";

import type { KeyCallOptions } from "#server/types/key-call-options.type";

/** The verified caller of one forwarded call. */
export interface GatewayVouchedCall {
  /** The actor the call runs as: a user, a service (acting for a user or not), or an API key's principal. */
  readonly actor: Actor;

  /** An API key's call options (credential, origin, sandbox); absent for a token. */
  readonly call?: KeyCallOptions;
}
