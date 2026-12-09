/**
 * Stackra file contract:
 * Purpose: `ActorMismatchError`, the refusal of a received event whose stored actor does not belong to the scope the
 *          envelope claims (`ScopeOwnership.holds` answered no): a forged envelope, or a producer that stamped the
 *          wrong tenant's actor (STA-3981).
 * Boundary: raised by the inbox before it claims the id, so nothing ran and nothing is recorded; the transport
 *           dead-letters the delivery (the cross-app inbox answers 403, the in-process relay and the queue brokers
 *           count it as a failed delivery, and a non-retryable refusal is not tried again). Kind `Forbidden`, never
 *           retryable (the same envelope fails the same check), code `actor_mismatch`; the details are the event id and
 *           the wire name, never the actor, the scope or the data. The inbox never answers this by running the
 *           listeners as the platform actor: that would hand a forger the most privileged actor of the claimed tenant.
 * Runtime: isomorphic
 * Governing contract: ADR 0495 (decision 2, amendment of 2026-12-09); ADR 0142 (the bus is trusted for actor identity,
 *                     but not blindly); ADR 0511 (decision 11: the verified producer); ADR 0328 (built with `create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * A received event's actor does not belong to the envelope's scope.
 *
 * @example
 * throw ActorMismatchError.create({ eventId: "evt_01", type: "orders.order.paid.v1" });
 */
export class ActorMismatchError extends Refusal({
  kind: ErrorKind.Forbidden,
  retryable: false,
}) {
  /** The id of the refused event. */
  eventId!: string;

  /** The wire name the event arrived with. */
  type!: string;
}
