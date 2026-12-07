/**
 * Stackra file contract:
 * Purpose: `MemoryTenantStandingDriver`, the in-memory `TenantStanding`: a map of tenant id to standing, for tests and
 *          single-process hosts.
 * Boundary: process memory only; never shared between instances. A tenant it holds nothing for is `active`, so a host
 *           that binds it without setting anything refuses no tenant. `set` records a standing.
 * Runtime: isomorphic
 * Governing contract: ADR 0138 (as amended); ADR 0266 (memory first); STA-3545.
 */
import { Driver } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";

import { TenantStandingState } from "#core/enums/tenant-standing-state.enum";
import { TenantStanding } from "#core/ports/tenant-standing.port";

/**
 * Standings in a map.
 *
 * @example
 * const standing = new MemoryTenantStandingDriver().set(tenantId, TenantStandingState.Suspended);
 */
export class MemoryTenantStandingDriver extends Driver(TenantStanding) {
  /** The standings by tenant id. */
  private readonly standings = new Map<PublicId<"scp">, TenantStandingState>();

  /** Records `tenant`'s standing; returns this driver. */
  set(tenant: PublicId<"scp">, state: TenantStandingState): this {
    this.standings.set(tenant, state);
    return this;
  }

  /** Implements `TenantStanding.of`, documented there. */
  async of(tenant: PublicId<"scp">): Promise<TenantStandingState> {
    return this.standings.get(tenant) ?? TenantStandingState.Active;
  }
}
