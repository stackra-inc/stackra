/**
 * Stackra file contract:
 * Purpose: `PostgresTenantDataKeyStoreDriver`, the `postgres` driver of `TenantDataKeyStore`: each tenant's wrapped
 *          keys in the tenant-owned, append-only `tenancy.tenant_data_keys`, through `TenantDataKeyService`, and their
 *          re-wraps under a newer root key version in `tenancy.tenant_data_key_wraps`, through
 *          `TenantDataKeyWrapService` (ADR 0188, amendment of 2026-12-08).
 * Boundary: runs in the call's tenant session only: a `tenantId` other than the running call's tenant is refused before
 *           any read or write, and row-level security hides every other tenant's rows besides. Ciphertext only.
 *           It lists `worker` in `runtimes` (ADR 0542 decision 5): it reaches Postgres only through the model services
 *           (`Database`, on Hyperdrive on Workers) and reads the tenant from `AsyncLocalStorage`, which workerd runs
 *           under `nodejs_compat`, so a Workers service keeps its tenants' keys in the same table as the engine.
 * Runtime: node
 * Governing contract: ADR 0188 (decision 2 and its amendments of 2026-11-09 and 2026-12-08); ADR 0239 (equality on
 *                     `tenant_id`); ADR 0542 (decision 5).
 */
import { Driver } from "@stackra/container";
import type { PublicId, WrappedDataKey } from "@stackra/contracts";

import { TenantDataKeyStore } from "#contracts/ports/tenant-data-key-store.port";
import type { DataKeyWrap } from "#contracts/types/data-key-wrap.type";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import type { TenantDataKeyWrapService } from "#node/services/tenant-data-key-wrap.service";
import type { TenantDataKeyService } from "#node/services/tenant-data-key.service";

/**
 * Wrapped keys in Postgres, per tenant.
 * @example
 * await tenancy.withTenant(actor, () => store.list(tenantId));
 */
export class PostgresTenantDataKeyStoreDriver extends Driver(TenantDataKeyStore, {
  runtimes: ["node", "worker"],
}) {
  /** The model service over the key rows. */
  private readonly keys: TenantDataKeyService;

  /** The model service over the re-wrap rows. */
  private readonly wraps: TenantDataKeyWrapService;

  /**
   * @param keys - the model service over `tenancy.tenant_data_keys`.
   * @param wraps - the model service over `tenancy.tenant_data_key_wraps`.
   */
  constructor(keys: TenantDataKeyService, wraps: TenantDataKeyWrapService) {
    super();
    this.keys = keys;
    this.wraps = wraps;
  }

  /**
   * Lists the tenant's wrapped data keys, oldest first (`TenantDataKeyStore.list`).
   * @throws RangeError when `tenantId` is not the running call's tenant.
   */
  list(tenantId: PublicId<"scp">): Promise<readonly WrappedDataKey[]> {
    this.inTenant(tenantId);
    return this.keys.listOf(tenantId);
  }

  /**
   * Adds a wrapped data key for the tenant, false when its id is already held (`TenantDataKeyStore.add`).
   * @throws RangeError when `tenantId` is not the running call's tenant.
   */
  add(tenantId: PublicId<"scp">, key: WrappedDataKey): Promise<boolean> {
    this.inTenant(tenantId);
    return this.keys.append(tenantId, key);
  }

  /**
   * Lists the tenant's re-wraps, oldest first (`TenantDataKeyStore.wrapsOf`).
   * @throws RangeError when `tenantId` is not the running call's tenant.
   */
  override wrapsOf(tenantId: PublicId<"scp">): Promise<readonly DataKeyWrap[]> {
    this.inTenant(tenantId);
    return this.wraps.listOf(tenantId);
  }

  /**
   * Appends a re-wrap for the tenant, false when it already holds that key wrapped by that root version
   * (`TenantDataKeyStore.addWrap`).
   * @throws RangeError when `tenantId` is not the running call's tenant.
   */
  override addWrap(tenantId: PublicId<"scp">, wrap: DataKeyWrap): Promise<boolean> {
    this.inTenant(tenantId);
    return this.wraps.append(wrap);
  }

  /** Refuses a tenant other than the running call's: the session's policy and the tenant column must agree. */
  private inTenant(tenantId: PublicId<"scp">): void {
    if (ACTIVE_TENANT.getStore() !== tenantId)
      throw new RangeError(
        "A tenant's data keys are read and written only inside that tenant's call",
      );
  }
}
