/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryTenantDataKeyStoreDriver`: keys and re-wraps listed per tenant, oldest first; a key id
 *          the tenant holds, or a re-wrap of the same key by the same root version, is not added again; one tenant's
 *          entries never show in another's list; a listed array is a copy.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0188 (amendments of 2026-11-09 and 2026-12-08).
 */
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { MemoryTenantDataKeyStoreDriver } from "#core/drivers/memory-tenant-data-key-store.driver";

const TENANT_A = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const TENANT_B = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1" as PublicId<"scp">;

describe(MemoryTenantDataKeyStoreDriver, () => {
  it("keeps each tenant's keys append-only and apart", async () => {
    const store = new MemoryTenantDataKeyStoreDriver();
    expect(await store.add(TENANT_A, { id: "k1", wrapped: "w1" })).toBe(true);
    expect(await store.add(TENANT_A, { id: "k1", wrapped: "other" })).toBe(false);
    expect(await store.add(TENANT_A, { id: "k2", wrapped: "w2" })).toBe(true);
    expect(await store.list(TENANT_A)).toEqual([
      { id: "k1", wrapped: "w1" },
      { id: "k2", wrapped: "w2" },
    ]);
    expect(await store.list(TENANT_B)).toEqual([]);
    const listed = (await store.list(TENANT_A)) as unknown[];
    listed.pop();
    expect(await store.list(TENANT_A)).toHaveLength(2);
  });

  it("keeps each tenant's re-wraps, one per key and root version", async () => {
    const store = new MemoryTenantDataKeyStoreDriver();
    expect(await store.wrapsOf(TENANT_A)).toEqual([]);
    expect(await store.addWrap(TENANT_A, { id: "k1", wrappedBy: "r2", wrapped: "a" })).toBe(true);
    expect(await store.addWrap(TENANT_A, { id: "k1", wrappedBy: "r2", wrapped: "b" })).toBe(false);
    expect(await store.addWrap(TENANT_A, { id: "k1", wrappedBy: "r3", wrapped: "c" })).toBe(true);
    expect(await store.addWrap(TENANT_A, { id: "k2", wrappedBy: "r2", wrapped: "d" })).toBe(true);
    expect((await store.wrapsOf(TENANT_A)).map((wrap) => wrap.wrapped)).toEqual(["a", "c", "d"]);
    expect(await store.wrapsOf(TENANT_B)).toEqual([]);
  });
});
