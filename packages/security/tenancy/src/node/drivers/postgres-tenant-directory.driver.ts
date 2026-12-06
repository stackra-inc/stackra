/**
 * Stackra file contract:
 * Purpose: `PostgresTenantDirectoryDriver`, the `postgres` driver of `TenantDirectory`: the tenants in
 *          `tenancy.tenants`, each with its scope node, through `TenantRegistryService`.
 * Boundary: runs in the caller's scope session: row security on `scope_path` shows an operator granted at the root
 *           every tenant, a tenant session its own, and a session with no granted path none (fail-closed). The read's
 *           authorisation is the session's grants and the `tenant:*` commands' audit; the operator is stored on each
 *           tenant it creates. A name is trimmed and must be 1 to 200 characters.
 * Runtime: node
 * Governing contract: ADR 0538 (decision 2); STA-1731 spec FR-001 and FR-018; ADR 0327 (decision 9); ADR 0263.
 */
import { Driver } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";

import { TenantDirectory } from "#core/ports/tenant-directory.port";
import type { TenantDraft } from "#core/types/tenant-draft.type";
import type { TenantRecord } from "#core/types/tenant-record.type";
import type { TenantRegistryService } from "#node/services/tenant-registry.service";

/**
 * Tenants in Postgres.
 * @example
 * await database.withScope(root, () => directory.create({ name: "Acme" }, "ada"));
 */
export class PostgresTenantDirectoryDriver extends Driver(TenantDirectory) {
  /** The model service over the directory rows. */
  private readonly registry: TenantRegistryService;

  /**
   * @param registry - the model service over `tenancy.tenants`.
   */
  constructor(registry: TenantRegistryService) {
    super();
    this.registry = registry;
  }

  /** The tenants the session sees, oldest first (`TenantDirectory.list`). */
  list(_operator: string): Promise<readonly TenantRecord[]> {
    return this.registry.listAll();
  }

  /**
   * Creates the tenant and its scope node on `operator`'s behalf (`TenantDirectory.create`).
   * @throws RangeError when the name is not 1 to 200 characters once trimmed, or the operator is empty.
   */
  create(draft: TenantDraft, operator: string): Promise<TenantRecord> {
    const name = draft.name.trim();
    if (name === "" || name.length > 200)
      return Promise.reject(new RangeError("A tenant's name is 1 to 200 characters"));
    if (operator.trim() === "")
      return Promise.reject(new RangeError("A tenant is created on an operator's behalf"));
    return this.registry.open({ ...draft, name }, operator);
  }

  /** The operations tenant's id, when one is marked and visible (`TenantDirectory.operationsTenant`). */
  operationsTenant(): Promise<PublicId<"scp"> | undefined> {
    return this.registry.operations();
  }

  /**
   * Marks the tenant `id` as the platform's operations tenant, unmarking any other.
   * @throws NotFoundError when the session sees no such tenant.
   */
  markOperations(id: PublicId<"scp">): Promise<void> {
    return this.registry.markOperations(id);
  }
}
