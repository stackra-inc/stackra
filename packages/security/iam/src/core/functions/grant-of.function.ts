/**
 * Stackra file contract:
 * Purpose: `grantOf(held)`, a stored grant as the port's `Grant`: the role, the node, and the expiry and grantor when
 *          set, without the holder, which the snapshot keeps once for all its grants.
 * Boundary: pure; returns a frozen object that carries no absent field, so the memory and the Postgres `RoleGrants`
 *           drivers answer `held` with equal values.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (decisions 1 and 2); ADR 0541 (decision 7.3).
 */
import type { Grant } from "#contracts/types/grant.type";
import type { HeldGrant } from "#contracts/types/held-grant.type";

/**
 * `held` without its principal.
 *
 * @example
 * grantOf({ principal: "usr_01j…", role: "owner", scope: root }); // { role: "owner", scope: root }
 */
export function grantOf(held: HeldGrant): Grant {
  return Object.freeze({
    role: held.role,
    scope: held.scope,
    ...(held.expiresAt === undefined ? {} : { expiresAt: held.expiresAt }),
    ...(held.grantedBy === undefined ? {} : { grantedBy: held.grantedBy }),
  });
}
