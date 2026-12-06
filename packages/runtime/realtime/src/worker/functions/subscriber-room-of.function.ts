/**
 * Stackra file contract:
 * Purpose: `subscriberRoomOf(session)`, the Durable Object a refresh channel subscriber's socket lives in: its
 *          tenant's object (`tenant.<id>`), or its principal's (`principal.<id>`) for a session without a tenant.
 * Boundary: pure; the session is the verified one the token carries, never the client's word. A scoped subscriber's
 *           principal channel reaches it through the registration the upgrade hook makes with the principal's object.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0225 (decision 1).
 */
import type { RealtimeSession } from "#contracts/types/realtime-session.type";

/**
 * The object a channel subscriber with `session` joins.
 *
 * @example
 * subscriberRoomOf({ principalId: "usr_1", scopeId: "ten_1" }); // "tenant.ten_1"
 */
export function subscriberRoomOf(
  session: Pick<RealtimeSession, "principalId" | "scopeId">,
): string {
  return session.scopeId === undefined
    ? `principal.${session.principalId}`
    : `tenant.${session.scopeId}`;
}
