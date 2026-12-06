/**
 * Stackra file contract:
 * Purpose: `TenantStoresConfig`, the configuration of the tenant stores (key `tenancy.tenant_stores`): the driver of
 *          `TenantDirectory` and of `TenantMembers`, and the running environment, which refuses a `memory` store
 *          outside `dev` and `test` at boot.
 * Boundary: a configuration class over `TenantStoresOptions`; its env map is `STACKRA_ENVIRONMENT` only, which makes
 *           `environment` runtime-only: `buildConfig` checks the variable against the one closed list and refuses a
 *           value for the field (STA-2844). Runway's `config.tenancy.tenant_stores` layer sets the drivers per
 *           environment (gen's `#stackra/runway-config`, applied by `bootApp`). No secret: the stores use the app's own
 *           database connection.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 1 and 5); ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0266
 *                     (decision 2); ADR 0296 (amendment 2026-11-26); STA-2844.
 */
import { Config } from "@stackra/config";

import { TenantStoresOptions } from "#core/schemas/tenant-stores-options.schema";

/**
 * The tenant stores' configuration.
 *
 * @example
 * const config = buildConfig(TenantStoresConfig, { values: { directory: "postgres", members: "postgres" } });
 */
export class TenantStoresConfig extends Config({
  schema: TenantStoresOptions,
  env: { environment: "STACKRA_ENVIRONMENT" },
}) {}
