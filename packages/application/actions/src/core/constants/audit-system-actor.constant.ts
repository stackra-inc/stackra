/**
 * Stackra file contract:
 * Purpose: `AUDIT_SYSTEM_ACTOR`, the actor of an audit event whose surface has no caller to name (a webhook endpoint
 *          disabled by the queue, a payment status moved by a provider's answer): the platform itself (STA-3958).
 * Boundary: a frozen constant; an event that knows its actor passes it instead.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 2: every entry names who acted).
 */
import { ActorKind } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";

/** The platform as an audit actor. */
export const AUDIT_SYSTEM_ACTOR: Actor = Object.freeze({
  kind: ActorKind.System,
  id: "sys_audit",
});
