/**
 * Stackra file contract:
 * Purpose: `TenantMembersConfig`, the member rules of a tenant (key `tenancy.tenant_members`): the owner role, the
 *          roles an outside member may hold and the invitation lifetime.
 * Boundary: a configuration class over `TenantMembersOptions` with no env map; a product's market pack or runway
 *           layer sets it. Rules only, no personal data.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 3); ADR 0294 (decisions 19 and 20).
 */
import { Config } from "@stackra/config";

import { TenantMembersOptions } from "#core/schemas/tenant-members-options.schema";

/**
 * The member rules' configuration.
 *
 * @example
 * const config = buildConfig(TenantMembersConfig, { values: { externalRoles: ["parent"] } });
 */
export class TenantMembersConfig extends Config({ schema: TenantMembersOptions }) {}
