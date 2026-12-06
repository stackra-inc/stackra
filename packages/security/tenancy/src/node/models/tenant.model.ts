/**
 * Stackra file contract:
 * Purpose: `Tenant`, one tenant as the `postgres` directory keeps it: its scope node and that node's path, its display
 *          name, whether it is the platform's operations tenant, and the operator who created it.
 * Boundary: data and indexes. Key `tenancy.tenant`, table `tenancy.tenants`, public ids `tnt_…`. A platform table
 *           (`Model.global`): the tenant id every other table carries is `scopeId` (the node's `scp_…` id), never this
 *           row's own id. Row-level security matches `scope_path` at or below the session's granted paths, so an
 *           operator granted at the root sees every tenant, a tenant session sees its own row, and a session with no
 *           granted path sees none (fail-closed). `MovesWithScope`: the row follows its node when the node moves. One
 *           row per node; at most one operations tenant (a partial unique index). Rows are added through
 *           `TenantRegistryService.open`.
 * Runtime: node
 * Governing contract: ADR 0538 (decision 2); ADR 0327 (decisions 3 and 9); ADR 0411 (subtree move); ADR 0294
 *                     (decisions 4, 11, 20 and 27); ADR 0135 (public ids).
 */
import type { PublicId } from "@stackra/contracts";
import { HasPublicId, Index, Model, MovesWithScope, Timestamps } from "@stackra/model";

/** A tenant in the directory. Traits add `id` and the timestamps. */
@Index(["scopeId"], { unique: true })
export class Tenant extends Model.global(HasPublicId("tnt"), Timestamps, MovesWithScope) {
  /** The tenant's scope node: the id every tenant-owned row carries as `tenant_id`. */
  scopeId!: PublicId<"scp">;

  /** That node's path, denormalised for row-level security. */
  scopePath!: string;

  /** The tenant's display name. */
  name!: string;

  /** Whether this is the platform's operations tenant, whose chain holds console audit entries. */
  isOperations = false;

  /** The operator who created the tenant. */
  createdBy!: string;
}
