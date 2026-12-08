/**
 * Stackra file contract:
 * Purpose: `InvitationStatus`, where a stored invitation to a tenant stands: pending, accepted or revoked.
 * Boundary: an `Enum.of` value plus the type of the same name. Codes are stored on the invitation, so a code never
 *           changes. `expired` is not one of them: it is never stored, and a pending invitation past its expiry reads
 *           as expired through the `TenantMembers` port.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 3); ADR 0208 (memberships); ADR 0294 (decision 16); ADR 0231 (snake_case
 *                     codes).
 */
import { Enum } from "@stackra/contracts";

/** The stored states of an invitation. */
export const InvitationStatus = Enum.of({
  /** Sent and not answered yet. */
  Pending: "pending",
  /** The invitee joined the tenant. */
  Accepted: "accepted",
  /** The tenant withdrew it. */
  Revoked: "revoked",
});

/** One of the codes above. */
export type InvitationStatus = Enum.Value<typeof InvitationStatus>;
