/**
 * Stackra file contract:
 * Purpose: the `TenantDataKeyStore` port: where each tenant's wrapped data keys live (ADR 0188 decision 2, amendment
 *          2026-11-09), oldest first, so one `KeyProvider` driver serves every tenant.
 * Boundary: an abstract class that is its own token, keyed `tenancy.TenantDataKeyStore`. Append-only: a key is added,
 *           never changed; deleting the tenant deletes its keys (the crypto-shred). It holds ciphertext only (KMS's, or
 *           the `secret` driver's Web Crypto wrapping), never a plaintext key, and never logs one. Drivers: `postgres`
 *           (the tenant-owned `tenancy.tenant_data_keys` and `tenancy.tenant_data_key_wraps`) and `memory` (dev and
 *           tests), picked by `TenantKeysConfig.store`.
 *           Re-wraps (ADR 0188, amendment of 2026-12-08): when the `secret` driver's root key rotates, a key already
 *           stored is wrapped again under the new root version and appended as a `DataKeyWrap` beside it, never in
 *           place, so the store stays append-only. `wrapsOf` and `addWrap` are not abstract: a store that keeps no
 *           re-wraps (a product's own driver written before them) answers none and refuses to add one, and the
 *           `secret` driver then keeps the older root version until the store can hold them.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (decision 2 and its amendments of 2026-11-09 and 2026-12-08); ADR 0173 (nobody reads a
 *                     value).
 */
import { Port } from "@stackra/contracts";
import type { PublicId, WrappedDataKey } from "@stackra/contracts";

import type { DataKeyWrap } from "#contracts/types/data-key-wrap.type";

/**
 * The wrapped data keys of each tenant.
 *
 * @example
 * const keys = await store.list(tenantId); // [{ id: "k1", wrapped: "…" }, { id: "k2", wrapped: "…" }]
 */
export abstract class TenantDataKeyStore extends Port {
  /** Type-only port key, so `DriverName<TenantDataKeyStore>` narrows to this port's drivers. */
  declare readonly "~key": "tenancy.TenantDataKeyStore";

  /** The tenant's wrapped keys, oldest first; empty before its first key is minted. */
  abstract list(tenantId: PublicId<"scp">): Promise<readonly WrappedDataKey[]>;

  /**
   * Adds the tenant's next key. A key id the tenant already has is not added again: `false`, so two callers that
   * mint the same next key at once keep the first.
   */
  abstract add(tenantId: PublicId<"scp">, key: WrappedDataKey): Promise<boolean>;

  /**
   * The tenant's re-wraps (its keys wrapped again under a newer root key version), oldest first; empty for a store
   * that keeps none.
   */
  async wrapsOf(_tenantId: PublicId<"scp">): Promise<readonly DataKeyWrap[]> {
    return [];
  }

  /**
   * Appends a re-wrap of one of the tenant's keys. A wrapping of the same key by the same root version is not added
   * again: `false`, so two sweeps that re-wrap at once keep the first.
   *
   * @throws RangeError for a store that keeps no re-wraps.
   */
  async addWrap(_tenantId: PublicId<"scp">, _wrap: DataKeyWrap): Promise<boolean> {
    throw new RangeError(
      "This TenantDataKeyStore keeps no re-wraps: keep the older root key version until it does",
    );
  }
}
