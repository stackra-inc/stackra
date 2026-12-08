/**
 * Stackra file contract:
 * Purpose: `checkRoleGrant(grant)`, the input rule every `RoleGrants` driver applies before it stores, reads or
 *          revokes a grant: a role key of 1 to 127 characters, a scope reference with a `scp_` id and an `ltree` path, and a real
 *          expiry instant.
 * Boundary: pure; throws `TypeError` (a wiring or caller error, never a refusal), so the memory and the Postgres drivers
 *           refuse the same inputs. Whether the node is the caller's to grant at is each driver's own check (the
 *           Postgres driver reads the call's tenant and granted paths); this checks shape only.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (decisions 1 and 2); ADR 0327 (decision 3: `ltree` paths); ADR 0541 (decision 6).
 */
import { isPublicId } from "@stackra/contracts";
import { isScopePath } from "@stackra/scope";

import type { Grant } from "#contracts/types/grant.type";

/** The longest role key the store keeps (`iam.role_grants.role`). */
const ROLE_MAX = 127;

/**
 * Throws when `grant` is not one a store can keep.
 *
 * @throws TypeError for an empty or over-long role, a scope id that is not a `scp_` public id, a path that is not an
 *         `ltree` path, or an expiry that is not a valid date.
 * @example
 * checkRoleGrant({ role: "owner", scope: { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1", path: "platform" } });
 */
export function checkRoleGrant(grant: Pick<Grant, "role" | "scope" | "expiresAt">): void {
  if (grant.role.length === 0 || grant.role.length > ROLE_MAX)
    throw new TypeError(`A role key holds 1 to ${ROLE_MAX} characters, got ${grant.role.length}`);
  if (!isPublicId(grant.scope.id, "scp"))
    throw new TypeError(`"${grant.scope.id}" is not a scope node's public id (scp_…)`);
  if (!isScopePath(grant.scope.path))
    throw new TypeError(`"${grant.scope.path}" is not a scope path`);
  if (grant.expiresAt !== undefined && Number.isNaN(grant.expiresAt.getTime()))
    throw new TypeError("A grant's expiry must be a valid date");
}
