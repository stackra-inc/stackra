/**
 * Stackra file contract:
 * Purpose: `PlacedTenantService`, the module service over `PlacedTenant`, for the `postgres` driver of
 *          `TenantPlacement`: answers a tenant's placement, places a tenant at sign-up and moves it to another cell.
 * Boundary: a `CrudService<PlacedTenant>`, so every read and write runs in the caller's transaction and scope session;
 *           row security on `scope_path` limits both to the session's granted subtrees, and nothing here adds a filter
 *           of its own. A placement's node and path come from @stackra/scope's `ScopeNodeService`, never from input, and
 *           must be a node at the tenant level. The region is set once (ADR 0353 d1): placing a placed tenant again is
 *           refused. A region is a runway region key (`eu`, `me`); a cell is a connection-set name.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 2, second slice); ADR 0353 (decisions 1 and 2); ADR 0172 (decision 3); ADR
 *                     0186 (decision 6); ADR 0327 (decisions 8 and 9); ADR 0105 as amended by ADR 0294.
 */
import type { PublicId } from "@stackra/contracts";
import { CrudService } from "@stackra/database";
import { PRIMARY_CONNECTION } from "@stackra/database/contracts";
import { NotFoundError } from "@stackra/errors";
import type { ScopeNodeService } from "@stackra/scope/node";

import { TenancyScopes } from "#core/enums/tenancy-scopes.enum";
import type { Placement } from "#core/types/placement.type";
import type { PlacedTenant } from "#node/models/placed-tenant.model";

/** A runway region key: a lowercase letter, then up to 31 lowercase letters, digits or `-`. */
const REGION = /^[a-z][a-z0-9-]{0,31}$/;

/** A connection-set name: a lowercase letter, then up to 62 lowercase letters, digits, `_` or `-`. */
const CELL = /^[a-z][a-z0-9_-]{0,62}$/;

/** `cell` when it is a connection-set name. */
function cellOf(cell: string): string {
  if (!CELL.test(cell)) throw new RangeError(`"${cell}" is not a cell: a connection-set name`);
  return cell;
}

/**
 * The tenants' placements.
 *
 * @example
 * await placements.place(tenantId, "me"); // the primary cell
 */
export class PlacedTenantService extends CrudService<PlacedTenant> {
  /** Reads the tenant's node and path. */
  private readonly nodes: ScopeNodeService;

  /**
   * @param nodes - the scope node service, which gives a tenant's node and path.
   */
  constructor(nodes: ScopeNodeService) {
    super();
    this.nodes = nodes;
  }

  /** The placement of `tenant`, or `undefined` when it has none or the session cannot see it. */
  async placementOf(tenant: PublicId<"scp">): Promise<Placement | undefined> {
    const row = await this.findOne({ scopeId: tenant } as never);
    return row === null ? undefined : Object.freeze({ region: row.region, cell: row.cell });
  }

  /**
   * Places `tenant` in `region` and `cell` (the primary cell by default), once.
   *
   * @throws RangeError when the region or the cell is malformed, the node is not a tenant, or the tenant is placed.
   * @throws NotFoundError when the session sees no such node.
   */
  place(
    tenant: PublicId<"scp">,
    region: string,
    cell: string = PRIMARY_CONNECTION,
  ): Promise<Placement> {
    if (!REGION.test(region))
      return Promise.reject(new RangeError(`"${region}" is not a runway region key`));
    const named = cellOf(cell);
    return this.step(() =>
      this.em().transactional(async () => {
        const node = await this.nodes.findOneOrFail({ id: tenant } as never);
        if (node.level !== TenancyScopes.Tenant)
          throw new RangeError(`${tenant} is a ${node.level} node, not a tenant`);
        if ((await this.findOne({ scopeId: tenant } as never)) !== null)
          throw new RangeError(`${tenant} is placed already; its region is fixed at sign-up`);
        await this.insert({
          scopeId: node.id,
          scopePath: node.scopePath,
          region,
          cell: named,
        } as never);
        return Object.freeze({ region, cell: named });
      }),
    );
  }

  /**
   * Moves `tenant` to `cell`; the region stays.
   *
   * @throws RangeError when the cell is malformed.
   * @throws NotFoundError when the session sees no placement of the tenant.
   */
  async moveCell(tenant: PublicId<"scp">, cell: string): Promise<void> {
    const moved = await this.updateWhere(
      { scopeId: tenant } as never,
      { cell: cellOf(cell) } as never,
    );
    if (moved === 0) throw NotFoundError.create();
  }
}
