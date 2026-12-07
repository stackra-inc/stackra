/**
 * Stackra file contract:
 * Purpose: `TenantStandingCheckDriver` (`tenant_standing_check`), a `TenancyCheck` (the first step of the action
 *          pipeline, for every request and job) that refuses what a suspended or closed tenant's standing blocks
 *          (`checkTenantStanding`), with no region check.
 * Boundary: the `TenancyCheck` gen binds in a service with call isolation and a `TenantStanding` driver other than the
 *           memory one (the owner of tenant state's) but no placement map, where the region guard would refuse every
 *           unplaced tenant; with a placement map gen binds `RegionGuardDriver`, which runs the same standing check
 *           before its region check. Over only the memory drivers gen binds no tenancy step at all.
 * Runtime: isomorphic
 * Governing contract: ADR 0138 (as amended: tenancy is the first step); ADR 0263 (a driver is named by its file);
 *                     STA-3545.
 */
import { type CallDescriptor, TenancyCheck } from "@stackra/actions/contracts";
import { Driver } from "@stackra/container";
import type { ScopeTree } from "@stackra/scope/contracts";

import type { TenantStandingConfig } from "#config/tenant-standing.config";
import { checkTenantStanding } from "#core/functions/check-tenant-standing.function";
import type { TenantStanding } from "#core/ports/tenant-standing.port";

/**
 * Refuses a held tenant's blocked call.
 *
 * @example
 * const check = new TenantStandingCheckDriver(standing, config, tree);
 * await check.check(call); // throws TenantSuspendedError for a suspended tenant's action
 */
export class TenantStandingCheckDriver extends Driver(TenancyCheck) {
  /**
   * @param standing - where tenants stand.
   * @param config - what each standing blocks.
   * @param tree - the scope tree.
   */
  constructor(
    private readonly standing: TenantStanding,
    private readonly config: TenantStandingConfig,
    private readonly tree: ScopeTree,
  ) {
    super();
  }

  /**
   * Resolves when the call's tenant may make this call.
   *
   * @throws TenantSuspendedError or TenantClosedError for what the tenant's standing blocks.
   */
  async check(call: CallDescriptor): Promise<void> {
    await checkTenantStanding(this.standing, this.config, this.tree, call);
  }
}
