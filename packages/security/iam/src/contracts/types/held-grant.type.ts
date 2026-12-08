/**
 * Stackra file contract:
 * Purpose: `HeldGrant`, one stored grant with the principal who holds it: what the `RoleGrants` drivers' reads (the
 *          IAM service's grant list and a principal's live grants) answer, beside the port's write.
 * Boundary: a type only. The grant half is the snapshot's `Grant` (role, node, optional expiry, who made it); the
 *           principal is a public id. No tenant: a store answers the running call's tenant only, so the tenant is never
 *           data here.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (decisions 1 and 2); ADR 0541 (decisions 6 and 7.3).
 */
import type { PublicId } from "@stackra/contracts";

import type { Grant } from "#contracts/types/grant.type";

/**
 * A grant and its holder.
 *
 * @example
 * const held: HeldGrant = { principal: "usr_01j…", role: "branch_manager", scope: { id: "scp_01j…", path: "platform.acme.riyadh" } };
 */
export interface HeldGrant extends Grant {
  /** The principal who holds the grant: a user, an agent or a service, by public id. */
  readonly principal: PublicId;
}
