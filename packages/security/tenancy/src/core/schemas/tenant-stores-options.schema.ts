/**
 * Stackra file contract:
 * Purpose: `TenantStoresOptions`, the shape of `TenantStoresConfig`: which driver keeps the tenants (`directory`),
 *          each tenant's members and invitations (`members`), its profile (`profile`), the tenant tokens (`tokens`),
 *          each tenant's region and cell (`placement`) and the cross-tenant shares (`shares`), and the running
 *          environment.
 * Boundary: a shape class; it registers this package's own schema (`TENANT_STORES_CONFIG_SCHEMA`) for itself when the
 *           module loads. The defaults are `memory` (ADR 0266 decision 2), allowed only in `dev` and `test`: a deployed
 *           environment (`STACKRA_ENVIRONMENT` `preview`, `staging` or `production`, as the one reader
 *           `readEnvironment` of @stackra/config settles it) names `postgres` in runway, or boot fails. Each field is
 *           typed `DriverName<Port>`, which is how gen ties the field to the port's driver table (`selectedBy`).
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1, 4 and 5, second slice); ADR 0294 (decisions 4, 19 and 26); ADR 0266;
 *                     ADR 0296 (amendment 2026-11-26); STA-2844.
 */
import "#core/types/tenant-store-driver-names.type";

import { StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { registerSchemas, Schema } from "@stackra/validation";

import type { TenantMembers } from "#contracts/ports/tenant-members.port";
import type { TenantProfile } from "#contracts/ports/tenant-profile.port";
import { TENANT_STORES_CONFIG_SCHEMA } from "#core/constants/tenant-stores-config-schema.constant";
import type { TenantDirectory } from "#core/ports/tenant-directory.port";
import type { TenantPlacement } from "#core/ports/tenant-placement.port";
import type { TenantShares } from "#core/ports/tenant-shares.port";
import type { TenantTokens } from "#core/ports/tenant-tokens.port";

/**
 * The tenant store settings.
 *
 * @example
 * export class TenantStoresConfig extends BaseTenantStoresConfig {
 *   override directory: DriverName<TenantDirectory> = "postgres";
 *   override members: DriverName<TenantMembers> = "postgres";
 *   override shares: DriverName<TenantShares> = "postgres";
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
   * Where each tenant's profile is kept on the server: `memory` (dev and tests) or `postgres` (`tenancy.profiles`). A
   * web or native app binds its generated client instead.
   */
  profile: DriverName<TenantProfile> = "memory";

  /**
   * Where the tenant tokens of anonymous links and feeds are kept, by hash: `memory` (dev and tests) or `postgres`
   * (`tenancy.issued_tokens`).
   */
  tokens: DriverName<TenantTokens> = "memory";

  /**
   * Where each tenant's region and cell are kept: `memory` (dev and tests) or `postgres` (`tenancy.placed_tenants`).
   */
  placement: DriverName<TenantPlacement> = "memory";

  /** Where the cross-tenant shares are kept: `memory` (dev and tests) or `postgres` (`tenancy.share_parties`). */
  shares: DriverName<TenantShares> = "memory";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep a store in `memory`; a deployed one
   * (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until each names `postgres`.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[TenantStoresOptions, TENANT_STORES_CONFIG_SCHEMA]]);
