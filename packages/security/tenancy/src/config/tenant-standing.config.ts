/**
 * Stackra file contract:
 * Purpose: `TenantStandingConfig`, the configuration of the tenancy step's standing check (key
 *          `tenancy.tenant_standing`): what a suspended and a closed tenant are blocked from, and the API areas the
 *          check leaves alone.
 * Boundary: a configuration class over `TenantStandingOptions` with no env map; runway's layer may set it per
 *           environment, and the defaults (a suspended tenant reads only, a closed one nothing, operators untouched)
 *           keep a boot with no configuration safe. Read by `TenantStandingCheckDriver` and `RegionGuardDriver`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0138 (as amended); STA-3545.
 */
import { Config } from "@stackra/config";

import { TenantStandingOptions } from "#core/schemas/tenant-standing-options.schema";

/**
 * The tenant standing configuration.
 *
 * @example
 * import { StandingBlock, TenantStandingConfig as BaseTenantStandingConfig } from "@stackra/tenancy";
 *
 * export class TenantStandingConfig extends BaseTenantStandingConfig {
 *   override suspended = StandingBlock.Everything;
 * }
 */
export class TenantStandingConfig extends Config({ schema: TenantStandingOptions }) {}
