/**
 * Stackra file contract:
 * Purpose: the `TenantStanding` port: where a tenant stands (`active`, `suspended`, `closed`), read by the tenancy step
 *          of every call (`TenantStandingCheckDriver`, and `RegionGuardDriver` before its region check).
 * Boundary: an abstract class that is its own token, kept in `.` beside `TenantPlacement`. The owner of tenant state
 *           (the OS tenancy service) implements it over the tenant's lifecycle; `MemoryTenantStandingDriver` serves
 *           tests and single-process hosts. It answers only: suspending, closing and reinstating are the owner's. A
 *           tenant the source does not know is `active`, so a fresh deployment never refuses its tenants; a source that
 *           cannot be reached throws, and the call then fails, never passes.
 * Runtime: isomorphic
 * Governing contract: ADR 0138 (as amended: tenancy is the first step); ADR 0263; STA-3545.
 */
import { Port, type PublicId } from "@stackra/contracts";

import type { TenantStandingState } from "#core/enums/tenant-standing-state.enum";

/**
 * Answers where a tenant stands.
 *
 * @example
 * const state = await standing.of(tenantId); // "suspended"
 */
export abstract class TenantStanding extends Port {
  /**
   * The standing of the tenant with id `tenant`; `active` when the source does not know it.
   *
   * @throws Error when the source cannot be reached; the call then fails, never passes.
   */
  abstract of(tenant: PublicId<"scp">): Promise<TenantStandingState>;
}
