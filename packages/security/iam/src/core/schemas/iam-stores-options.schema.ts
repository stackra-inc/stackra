/**
 * Stackra file contract:
 * Purpose: `IamStoresOptions`, the shape of `IamStoresConfig`: which driver keeps the role grants (`grants`) and the
 *          running environment.
 * Boundary: a shape class; it registers this package's own schema (`IAM_STORES_CONFIG_SCHEMA`) for itself when the
 *           module loads. The default is `memory` (ADR 0266 decision 2), allowed only in `dev` and `test`: a deployed
 *           environment (`STACKRA_ENVIRONMENT` `preview`, `staging` or `production`, as the one reader
 *           `readEnvironment` of @stackra/config settles it) names `postgres` in runway, or boot fails. Each field is
 *           typed `DriverName<Port>`, which is how gen ties the field to the port's driver table (`selectedBy`).
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1, 4, 5 and 7.3); ADR 0294 (decisions 4, 19 and 26); ADR 0266; ADR 0296
 *                     (amendment 2026-11-26); STA-2844.
 */
import "#core/types/iam-store-driver-names.type";

import { StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { registerSchemas, Schema } from "@stackra/validation";

import type { RoleGrants } from "#contracts/ports/role-grants.port";
import { IAM_STORES_CONFIG_SCHEMA } from "#core/constants/iam-stores-config-schema.constant";

/**
 * The IAM store settings.
 *
 * @example
 * export class IamStoresConfig extends BaseIamStoresConfig {
 *   override grants: DriverName<RoleGrants> = "postgres";
 * }
 */
export class IamStoresOptions extends Schema {
  /** Where the role grants are kept: `memory` (dev and tests) or `postgres` (`iam.role_grants`). */
  grants: DriverName<RoleGrants> = "memory";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep a store in `memory`; a deployed one
   * (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until each names `postgres`.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[IamStoresOptions, IAM_STORES_CONFIG_SCHEMA]]);
