/**
 * Stackra file contract:
 * Purpose: `PostgresTenantPlacementDriver`, the `postgres` driver of `TenantPlacement`: each tenant's region and cell in
 *          `tenancy.placed_tenants`, through `PlacedTenantService`, for the region guard and the connection resolver.
 * Boundary: reads only, in the caller's scope session: row security on `scope_path` shows a session the placements at
 *           or below its granted paths, so outside every scope session it answers `undefined`, which the region guard
 *           and the resolver refuse (fail-closed). A value that is not a tenant id answers `undefined` without a read.
 *           Placing and moving a tenant are `PlacedTenantService`'s.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 2 and 6, second slice); ADR 0353 (decisions 1 and 2); ADR 0172 (decision
 *                     3); stackra-310.
 */
import { Driver } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";

import { isTenantId } from "#core/functions/is-tenant-id.function";
import { TenantPlacement } from "#core/ports/tenant-placement.port";
import type { Placement } from "#core/types/placement.type";
import type { PlacedTenantService } from "#node/services/placed-tenant.service";

/**
 * Placements in Postgres.
 * @example
 * await database.withScope(scope, () => placements.of(tenantId)); // { region: "me", cell: "primary" }
 */
export class PostgresTenantPlacementDriver extends Driver(TenantPlacement) {
  /** The placement rows. */
  private readonly placements: PlacedTenantService;

  /**
   * @param placements - the model service over `tenancy.placed_tenants`.
   */
  constructor(placements: PlacedTenantService) {
    super();
    this.placements = placements;
  }

  /** The placement of `tenant` the session sees, or `undefined` (`TenantPlacement.of`). */
  async of(tenant: PublicId<"scp">): Promise<Placement | undefined> {
    return isTenantId(tenant) ? this.placements.placementOf(tenant) : undefined;
  }
}
