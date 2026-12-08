/**
 * Stackra file contract:
 * Purpose: `MemoryTenantDataKeyStoreDriver`, the `memory` driver of `TenantDataKeyStore`: each tenant's wrapped keys and
 *          their re-wraps in process, oldest first, for dev and tests.
 * Boundary: append-only, as the port says: a key id a tenant already has is not added again, nor a re-wrap of the same
 *           key by the same root version. Lost when the process ends, so it never holds a production key (and on
 *           Cloudflare Workers each isolate would hold its own). Holds ciphertext only.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendments of 2026-11-09 and 2026-12-08); ADR 0266 (memory first).
 */
import { Driver } from "@stackra/container";
import type { PublicId, WrappedDataKey } from "@stackra/contracts";

import { TenantDataKeyStore } from "#contracts/ports/tenant-data-key-store.port";
import type { DataKeyWrap } from "#contracts/types/data-key-wrap.type";

/**
 * Wrapped keys in process memory.
 * @example
 * const store = new MemoryTenantDataKeyStoreDriver();
 * await store.add(tenantId, { id: "k1", wrapped });
 */
export class MemoryTenantDataKeyStoreDriver extends Driver(TenantDataKeyStore) {
  /** Each tenant's keys, oldest first. */
  private readonly keys = new Map<string, WrappedDataKey[]>();

  /** Each tenant's re-wraps, oldest first. */
  private readonly wraps = new Map<string, DataKeyWrap[]>();

  /** Lists the tenant's wrapped data keys, oldest first (`TenantDataKeyStore.list`). */
  async list(tenantId: PublicId<"scp">): Promise<readonly WrappedDataKey[]> {
    return [...(this.keys.get(tenantId) ?? [])];
  }

  /** Adds a wrapped data key for the tenant, false when its id is already held (`TenantDataKeyStore.add`). */
  async add(tenantId: PublicId<"scp">, key: WrappedDataKey): Promise<boolean> {
    const held = this.keys.get(tenantId) ?? [];
    if (held.some((one) => one.id === key.id)) return false;
    held.push(Object.freeze({ id: key.id, wrapped: key.wrapped }));
    this.keys.set(tenantId, held);
    return true;
  }

  /** Lists the tenant's re-wraps, oldest first (`TenantDataKeyStore.wrapsOf`). */
  override async wrapsOf(tenantId: PublicId<"scp">): Promise<readonly DataKeyWrap[]> {
    return [...(this.wraps.get(tenantId) ?? [])];
  }

  /**
   * Appends a re-wrap, false when the tenant already holds one of the same key by the same root version
   * (`TenantDataKeyStore.addWrap`).
   */
  override async addWrap(tenantId: PublicId<"scp">, wrap: DataKeyWrap): Promise<boolean> {
    const held = this.wraps.get(tenantId) ?? [];
    if (held.some((one) => one.id === wrap.id && one.wrappedBy === wrap.wrappedBy)) return false;
    held.push(Object.freeze({ id: wrap.id, wrappedBy: wrap.wrappedBy, wrapped: wrap.wrapped }));
    this.wraps.set(tenantId, held);
    return true;
  }
}
