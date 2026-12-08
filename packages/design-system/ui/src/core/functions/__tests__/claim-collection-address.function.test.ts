/**
 * Stackra file contract:
 * Purpose: proves `claimCollectionAddress` gives the address to the first list that claims it, refuses every other
 *          until the owner lets go, grants the owner again (a strict-mode remount), and that a stale release from a
 *          list that lost the address changes nothing.
 * Boundary: the module's shared owner; each test lets go of what it claimed.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the first table on a
 *          page owns the address); ADR 0022 (test placement).
 */
import { claimCollectionAddress } from "#core/functions/claim-collection-address.function";

describe("claimCollectionAddress", () => {
  it("gives the address to the first list and to no other until it lets go", () => {
    const first = Symbol("first");
    const second = Symbol("second");
    const release = claimCollectionAddress(first);
    expect(release).not.toBeNull();
    expect(claimCollectionAddress(second)).toBeNull();
    release?.();
    const next = claimCollectionAddress(second);
    expect(next).not.toBeNull();
    next?.();
  });

  it("grants the owner again, and ignores a release that is no longer the owner's", () => {
    const first = Symbol("first");
    const second = Symbol("second");
    const stale = claimCollectionAddress(first);
    expect(claimCollectionAddress(first)).not.toBeNull();
    stale?.();
    const owner = claimCollectionAddress(second);
    stale?.();
    expect(claimCollectionAddress(first)).toBeNull();
    owner?.();
  });
});
