/**
 * Stackra file contract:
 * Purpose: `refuseMemberRole(kind, role, externalRoles)`, the outside-member rule of a tenant: an outside member holds
 *          only a role in `externalRoles`, and staff hold none of them. It throws `ExternalRoleNotAllowedError` when
 *          `role` breaks the rule; an empty `externalRoles` means no rule.
 * Boundary: pure. The `postgres` driver of `TenantMembers` calls it before an invitation or a role change is written.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 3); OS ADR 0010 (external members); ADR 0140 (refusal codes).
 */
import { ExternalRoleNotAllowedError } from "#core/errors/external-role-not-allowed.error";

/**
 * Throws when `role` does not fit a member of `kind`.
 *
 * @param kind - `internal` for staff, `external` for an outside member.
 * @param role - the role code asked for.
 * @param externalRoles - the roles an outside member may hold; empty for no rule.
 * @throws ExternalRoleNotAllowedError when the role does not fit the kind.
 * @example
 * refuseMemberRole("external", "admin", ["parent"]); // throws external_role_not_allowed
 */
export function refuseMemberRole(
  kind: "internal" | "external",
  role: string,
  externalRoles: readonly string[],
): void {
  if (externalRoles.length === 0) return;
  if ((kind === "external") !== externalRoles.includes(role))
    throw ExternalRoleNotAllowedError.create();
}
