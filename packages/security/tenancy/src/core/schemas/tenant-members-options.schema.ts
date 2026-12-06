/**
 * Stackra file contract:
 * Purpose: `TenantMembersOptions`, the shape of `TenantMembersConfig`: the owner role a tenant must keep one holder
 *          of, the roles an outside member may hold, and how many days an invitation lasts.
 * Boundary: a shape class; it registers this package's own schema (`TENANT_MEMBERS_CONFIG_SCHEMA`) for itself when the
 *           module loads. The `postgres` driver of `TenantMembers` reads it; the `memory` driver keeps its own `set`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 3); ADR 0294 (decisions 4, 19 and 26); ADR 0208.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { TENANT_MEMBERS_CONFIG_SCHEMA } from "#core/constants/tenant-members-config-schema.constant";

/**
 * The member rules.
 *
 * @example
 * export class TenantMembersConfig extends BaseTenantMembersConfig {
 *   override externalRoles = ["parent", "guardian"];
 * }
 */
export class TenantMembersOptions extends Schema {
  /** How many days an invitation stays usable after it is sent. */
  @Int({
    min: 1,
    max: 90,
  })
  invitationDays = 7;

  /** The role a tenant must keep one holder of: its last holder cannot be demoted or removed. */
  ownerRole = "owner";

  /** The roles an outside member may hold; staff may hold none of them. Empty: no rule. */
  externalRoles: string[] = [];
}

registerSchemas([[TenantMembersOptions, TENANT_MEMBERS_CONFIG_SCHEMA]]);
