/**
 * Stackra file contract:
 * Purpose: `TENANT_MEMBERS_CONFIG_SCHEMA`, the zod schema this package ships for `TenantMembersConfig` (exported as
 *          `TenantMembersConfig$`): the role a tenant must keep one holder of, the roles an outside member may hold,
 *          and how many days an invitation lasts.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `TenantMembersOptions`' initializers (tested). Role codes are data a product's
 *           market pack sets, never code.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 3); ADR 0294 (decision 26); ADR 0208 (memberships); OS ADR 0010 (external
 *                     members).
 */
import { z } from "zod";

/** One role code: lowercase, digits and `_`, 1 to 63 characters. */
const ROLE = z.string().regex(/^[a-z][a-z0-9_]{0,62}$/);

/** The shipped `TenantMembersConfig$`. */
export const TENANT_MEMBERS_CONFIG_SCHEMA = z.object({
  ownerRole: ROLE.default("owner"),
  externalRoles: z.array(ROLE).max(100).default([]),
  invitationDays: z.int().min(1).max(90).default(7),
});
