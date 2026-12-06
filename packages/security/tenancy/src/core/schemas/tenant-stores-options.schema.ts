/**
 * Stackra file contract:
 * Purpose: `TenantStoresOptions`, the shape of `TenantStoresConfig`: which driver keeps the tenants (`directory`),
 *          which keeps each tenant's members and invitations (`members`), and the running environment.
 * Boundary: a shape class; it registers this package's own schema (`TENANT_STORES_CONFIG_SCHEMA`) for itself when the
 *           module loads. The defaults are `memory` (ADR 0266 decision 2), allowed only in `dev` and `test`: a deployed
 *           environment (`STACKRA_ENVIRONMENT` `preview`, `staging` or `production`, as the one reader
 *           `readEnvironment` of @stackra/config settles it) names `postgres` in runway, or boot fails. Each field is
 *           typed `DriverName<Port>`, which is how gen ties the field to the port's driver table (`selectedBy`).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 1, 4 and 5); ADR 0294 (decisions 4, 19 and 26); ADR 0266; ADR 0296
 *                     (amendment 2026-11-26); STA-2844.
 */
import "#core/types/tenant-store-driver-names.type";

import { StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { registerSchemas, Schema } from "@stackra/validation";

import type { TenantMembers } from "#contracts/ports/tenant-members.port";
import { TENANT_STORES_CONFIG_SCHEMA } from "#core/constants/tenant-stores-config-schema.constant";
import type { TenantDirectory } from "#core/ports/tenant-directory.port";

/**
 * The tenant store settings.
 *
 * @example
 * export class TenantStoresConfig extends BaseTenantStoresConfig {
 *   override directory: DriverName<TenantDirectory> = "postgres";
 *   override members: DriverName<TenantMembers> = "postgres";
 * }
 */
export class TenantStoresOptions extends Schema {
  /** Where the tenants are kept: `memory` (dev and tests) or `postgres` (`tenancy.tenants`). */
  directory: DriverName<TenantDirectory> = "memory";

  /**
   * Where each tenant's members and invitations are kept on the server: `memory` (dev and tests) or `postgres`
   * (`tenancy.memberships` and `tenancy.invitations`). A web or native app binds its generated client instead.
   */
  members: DriverName<TenantMembers> = "memory";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep a store in `memory`; a deployed one
   * (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until each names `postgres`.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[TenantStoresOptions, TENANT_STORES_CONFIG_SCHEMA]]);
