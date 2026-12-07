/**
 * Stackra file contract:
 * Purpose: `checkTenantStanding`, the standing half of the tenancy step: it finds the call's tenant (from the call's
 *          scope, else from the scope the actor claims, through the tree, so a branch answers for its tenant), asks
 *          `TenantStanding` where it stands, and refuses what `TenantStandingConfig` says that standing blocks:
 *          `tenant_suspended` or `tenant_closed`.
 * Boundary: shared by `TenantStandingCheckDriver` and `RegionGuardDriver`, so the one `TenancyCheck` binding always
 *           checks the standing. A call with no scope, a scope above every tenant, or an exempt API area (the platform
 *           area by default) passes without a lookup. `actions` blocks only actions, so a held tenant can still read
 *           and export; `everything` blocks queries too. A standing source that cannot be reached throws its own
 *           error, and the call fails, never passes.
 * Runtime: isomorphic
 * Governing contract: ADR 0138 (as amended: tenancy is the first step); ADR 0294 (decision 19); STA-3545.
 */
import type { CallDescriptor } from "@stackra/actions/contracts";
import type { PublicId } from "@stackra/contracts";
import type { ScopeTree } from "@stackra/scope/contracts";

import type { TenantStandingConfig } from "#config/tenant-standing.config";
import { StandingBlock } from "#core/enums/standing-block.enum";
import { TenantStandingState } from "#core/enums/tenant-standing-state.enum";
import { TenantClosedError } from "#core/errors/tenant-closed.error";
import { TenantSuspendedError } from "#core/errors/tenant-suspended.error";
import { tenantOf } from "#core/functions/tenant-of.function";
import type { TenantStanding } from "#core/ports/tenant-standing.port";

/** The tenant `call` acts in, through the tree, or `undefined` for a platform call. */
async function callTenant(
  tree: ScopeTree,
  call: CallDescriptor,
): Promise<PublicId<"scp"> | undefined> {
  if (call.scope !== undefined) return tenantOf(tree, call.scope);
  if (call.scopeId === undefined) return undefined;
  const claimed = await tree.node(call.scopeId as PublicId<"scp">);
  return claimed === undefined ? undefined : tenantOf(tree, claimed);
}

/**
 * Resolves when the call's tenant may make this call.
 *
 * @param standing - where tenants stand.
 * @param config - what each standing blocks, and the exempt areas.
 * @param tree - where a scope's tenant is found.
 * @param call - the call the pipeline is about to run.
 * @throws TenantSuspendedError when the tenant is suspended and the configuration blocks this call for it.
 * @throws TenantClosedError when the tenant is closed and the configuration blocks this call for it.
 * @example
 * await checkTenantStanding(standing, config, tree, call); // throws TenantSuspendedError for a held tenant's action
 */
export async function checkTenantStanding(
  standing: TenantStanding,
  config: TenantStandingConfig,
  tree: ScopeTree,
  call: CallDescriptor,
): Promise<void> {
  if (config.exemptAreas.includes(call.area)) return;
  const tenant = await callTenant(tree, call);
  if (tenant === undefined) return;
  const state = await standing.of(tenant);
  if (state === TenantStandingState.Active) return;
  const block = state === TenantStandingState.Suspended ? config.suspended : config.closed;
  const blocked =
    block === StandingBlock.Everything ||
    (block === StandingBlock.Actions && call.kind === "action");
  if (!blocked) return;
  throw state === TenantStandingState.Suspended
    ? TenantSuspendedError.create()
    : TenantClosedError.create();
}
