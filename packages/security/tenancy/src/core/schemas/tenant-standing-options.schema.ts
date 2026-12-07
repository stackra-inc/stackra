/**
 * Stackra file contract:
 * Purpose: `TenantStandingOptions`, the shape of `TenantStandingConfig`: what a suspended tenant is blocked from
 *          (`actions` by default: it can still see and export its data), what a closed tenant is blocked from
 *          (`everything` by default), and the API areas the standing check leaves alone (`platform` by default, so an
 *          operator can still act for a held tenant, to reinstate it).
 * Boundary: a shape class; it registers this package's own schema (`TENANT_STANDING_CONFIG_SCHEMA`) when the module
 *           loads. Values only, never a rule in code: an operator changes what a standing blocks per deployment without a
 *           code change. Not per tenant: a held tenant cannot loosen its own hold.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26: configuration, not code); ADR 0138 (as amended); STA-3545.
 */
import { ApiArea } from "@stackra/contracts";
import { Field, registerSchemas, Schema } from "@stackra/validation";

import { TENANT_STANDING_CONFIG_SCHEMA } from "#core/constants/tenant-standing-config-schema.constant";
import { StandingBlock } from "#core/enums/standing-block.enum";

/**
 * The tenant standing settings.
 *
 * @example
 * export class TenantStandingConfig extends BaseTenantStandingConfig {
 *   override suspended = StandingBlock.Everything;
 * }
 */
export class TenantStandingOptions extends Schema {
  /** What a suspended tenant is blocked from: `actions` (the default; reads still run), `everything` or `nothing`. */
  // reason: an Enum.of code with its default, which the shipped schema states
  @Field(TENANT_STANDING_CONFIG_SCHEMA.shape.suspended)
  suspended: StandingBlock = StandingBlock.Actions;

  /** What a closed tenant is blocked from: `everything` (the default), `actions` or `nothing`. */
  // reason: an Enum.of code with its default, which the shipped schema states
  @Field(TENANT_STANDING_CONFIG_SCHEMA.shape.closed)
  closed: StandingBlock = StandingBlock.Everything;

  /** The API areas the standing check leaves alone: `platform` by default, so operators can act for a held tenant. */
  // reason: a list of ApiArea codes, which the shipped schema states
  @Field(TENANT_STANDING_CONFIG_SCHEMA.shape.exemptAreas)
  exemptAreas: ApiArea[] = [ApiArea.Platform];
}

registerSchemas([[TenantStandingOptions, TENANT_STANDING_CONFIG_SCHEMA]]);
