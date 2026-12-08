/**
 * Stackra file contract:
 * Purpose: unit tests of the `TenantDataKeyStore` port's re-wrap defaults: a store written before re-wraps (only `list`
 *          and `add`) answers no re-wraps and refuses to add one, so the `secret` driver keeps the older root version.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0188 (amendment of 2026-12-08).
 */
import { Driver } from "@stackra/container";
import type { PublicId, WrappedDataKey } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { TenantDataKeyStore } from "#contracts/ports/tenant-data-key-store.port";

const TENANT = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;

/** A store with the two abstract methods only. */
class KeysOnly extends Driver(TenantDataKeyStore) {
  /** No keys. */
  async list(): Promise<readonly WrappedDataKey[]> {
    return [];
  }

  /** Takes nothing. */
  async add(): Promise<boolean> {
    return false;
  }
}

describe(TenantDataKeyStore, () => {
  it("answers no re-wraps and refuses to add one by default", async () => {
    const store = new KeysOnly();
    expect(await store.wrapsOf(TENANT)).toEqual([]);
    await expect(
      store.addWrap(TENANT, { id: "k1", wrappedBy: "r2", wrapped: "w" }),
    ).rejects.toThrow(
      "This TenantDataKeyStore keeps no re-wraps: keep the older root key version until it does",
    );
  });
});
