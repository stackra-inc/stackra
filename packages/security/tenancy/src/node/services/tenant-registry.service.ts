/**
 * Stackra file contract:
 * Purpose: `TenantRegistryService`, the module service over `Tenant`, for the `postgres` driver of `TenantDirectory`:
 *          lists the tenants, opens one (its scope node at the `tenant` level and its directory row, in one
 *          transaction), names the operations tenant and marks it.
 * Boundary: a `CrudService<Tenant>`, so every read and write runs in the caller's transaction and scope session; row
 *           security on `scope_path` limits both to the session's granted subtrees, and nothing here adds a filter of
 *           its own. The node is added through @stackra/scope's `ScopeNodeService`, which checks the level rule; the
 *           deployment must list `TENANT_SCOPE_LEVEL` in `ScopeConfig.levels`. With no parent named, the tenant goes
 *           under the one node the session sees at a level that takes tenants; none or several is refused.
 * Runtime: node
 * Governing contract: ADR 0538 (decision 2); ADR 0327 (decisions 2, 3, 8 and 9); ADR 0105 as amended by ADR 0294.
 */
import type { PublicId, ScopeRef } from "@stackra/contracts";
import { CrudService } from "@stackra/database";
import { NotFoundError } from "@stackra/errors";
import { childLevelsOf, type ScopeConfig } from "@stackra/scope";
import type { ScopeNodeService } from "@stackra/scope/node";

import { TenancyScopes } from "#core/enums/tenancy-scopes.enum";
import { tenantLabelOf } from "#core/functions/tenant-label-of.function";
import type { TenantDraft } from "#core/types/tenant-draft.type";
import type { TenantRecord } from "#core/types/tenant-record.type";
import type { Tenant } from "#node/models/tenant.model";

/** The directory's view of one row. */
const recordOf = (row: Tenant): TenantRecord =>
  Object.freeze({ id: row.scopeId, name: row.name, createdAt: row.createdAt });

/**
 * The tenant directory rows.
 *
 * @example
 * const acme = await registry.open({ name: "Acme" }, "ada");
 */
export class TenantRegistryService extends CrudService<Tenant> {
  /** Adds the tenant's scope node. */
  private readonly nodes: ScopeNodeService;

  /** The deployment's levels, to find where a tenant may sit. */
  private readonly scope: ScopeConfig;

  /**
   * @param nodes - the scope node service, which adds the tenant's node.
   * @param scope - the deployment's scope levels and root.
   */
  constructor(nodes: ScopeNodeService, scope: ScopeConfig) {
    super();
    this.nodes = nodes;
    this.scope = scope;
  }

  /** The tenants the session sees, oldest first. */
  async listAll(): Promise<readonly TenantRecord[]> {
    const rows = await this.find(
      {} as never,
      { orderBy: { createdAt: "asc", id: "asc" } } as never,
    );
    return rows.map(recordOf);
  }

  /**
   * Opens the tenant `draft` describes on `operator`'s behalf: its scope node, then its row, in one transaction, so
   * neither is kept without the other.
   *
   * @throws RangeError when no parent is named and the session sees no node, or several, at a level that takes tenants.
   * @throws NotFoundError when the parent is not a node the session sees.
   * @throws ScopeLevelInvalidError when the tenant level cannot sit under the parent.
   */
  open(draft: TenantDraft, operator: string): Promise<TenantRecord> {
    return this.step(() =>
      this.em().transactional(async () => {
        const parent = draft.parent ?? (await this.defaultParent());
        const node = await this.nodes.add({
          parent,
          level: TenancyScopes.Tenant,
          label: tenantLabelOf(draft.name),
          name: draft.name,
        });
        const row = await this.insert({
          scopeId: node.id,
          scopePath: node.scopePath,
          name: draft.name,
          createdBy: operator,
        } as never);
        return recordOf(row);
      }),
    );
  }

  /** The scope id of the operations tenant, or `undefined` when none is marked or the session cannot see it. */
  async operations(): Promise<PublicId<"scp"> | undefined> {
    const row = await this.findOne({ isOperations: true } as never);
    return row?.scopeId;
  }

  /**
   * Marks the tenant whose scope node is `scopeId` as the operations tenant, unmarking any other first.
   *
   * @throws NotFoundError when the session sees no such tenant.
   */
  markOperations(scopeId: PublicId<"scp">): Promise<void> {
    return this.step(() =>
      this.em().transactional(async () => {
        await this.updateWhere({ isOperations: true } as never, { isOperations: false } as never);
        const marked = await this.updateWhere(
          { scopeId } as never,
          { isOperations: true } as never,
        );
        if (marked === 0) throw NotFoundError.create();
      }),
    );
  }

  /** The one node the session sees at a level (other than `tenant`) that takes a tenant child. */
  private async defaultParent(): Promise<ScopeRef> {
    const levels = this.scope.levels
      .map((level) => level.key)
      .filter(
        (key) =>
          key !== TenancyScopes.Tenant &&
          childLevelsOf(this.scope.levels, key).includes(TenancyScopes.Tenant),
      );
    const found = await this.nodes.find({ level: { $in: levels } } as never, { limit: 2 } as never);
    const [only] = found;
    if (only === undefined || found.length > 1)
      throw new RangeError(
        `A new tenant needs a parent: the session sees ${found.length === 0 ? "no node" : "several nodes"} ` +
          `that takes tenants (levels ${levels.join(", ") || "none"}); name the parent`,
      );
    return { id: only.id, path: only.scopePath };
  }
}
