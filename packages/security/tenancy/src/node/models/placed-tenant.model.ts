/**
 * Stackra file contract:
 * Purpose: `PlacedTenant`, one tenant's placement as the `postgres` driver of `TenantPlacement` keeps it: its scope node
 *          and that node's path, the region it was placed in and the cell that serves it.
 * Boundary: data and indexes. Key `tenancy.placed_tenant`, table `tenancy.placed_tenants`, public ids `tpm_…`. A
 *           platform table (`Model.global`): the tenant id is `scopeId`, never this row's own id. Row-level security
 *           matches `scope_path` at or below the session's granted paths, like `Tenant`: an operator granted at the root
 *           sees every placement, a tenant session its own, and a session with no granted path none (fail-closed).
 *           `MovesWithScope`: the row follows its node. One row per tenant. The region is fixed at sign-up (ADR 0353
 *           d1); the cell changes only by a move job. Rows are added through `PlacedTenantService.place`.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 2, second slice); ADR 0353 (decisions 1 and 2); ADR 0172 (decision 3); ADR
 *                     0186 (decision 6); ADR 0411 (subtree move); ADR 0294 (decisions 4, 11, 20 and 27).
 */
import type { PublicId } from "@stackra/contracts";
import { HasPublicId, Index, Model, MovesWithScope, Timestamps } from "@stackra/model";

/** A tenant's placement. Traits add `id` and the timestamps. */
@Index(["scopeId"], { unique: true })
export class PlacedTenant extends Model.global(HasPublicId("tpm"), Timestamps, MovesWithScope) {
  /** The tenant's scope node: the tenant id the placement answers for. */
  scopeId!: PublicId<"scp">;

  /** That node's path, denormalised for row-level security. */
  scopePath!: string;

  /** The runway region key the tenant was placed in at sign-up (`eu`, `me`); fixed. */
  region!: string;

  /** The cell, a connection-set name; `primary` until cells exist. */
  cell!: string;
}
