/**
 * Stackra file contract:
 * Purpose: unit tests of `seedDevOwner`: the dev user gets owner at the scope root through the production path (the
 *          store-backed `PolicySource` and the decision point), so it holds any permission at the root and below while
 *          another user still holds nothing; the root is `ScopeConfig.root` with the tree's node id when the tree has
 *          it; a held snapshot is never replaced (a restart, a real IAM event); no store bound writes nothing (STA-2810).
 * Boundary: test only; memory drivers and a minimal container stand-in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0208 (decisions 1 to 4); ADR 0132 (decision 5); STA-2810.
 */
import type { Container } from "@stackra/container";
import { type Actor, ActorKind, type Clock, type PublicId, Realm } from "@stackra/contracts";
import { MemoryScopeTreeDriver, ScopeConfig } from "@stackra/scope";
import { ScopeTree } from "@stackra/scope/contracts";
import { describe, expect, it } from "@stackra/testing";

import { PolicySnapshotStore } from "#contracts/index";
import { MemoryPolicySnapshotStoreDriver } from "#core/drivers/memory-policy-snapshot-store.driver";
import { StorePolicySourceDriver } from "#core/drivers/store-policy-source.driver";
import { seedDevOwner } from "#core/functions/seed-dev-owner.function";
import { PolicyDecisionPointService } from "#core/services/policy-decision-point.service";

const DEV: PublicId<"usr"> = "usr_01j9z3k4m5n6p7q8r9s0t1v2w3";
const OTHER: PublicId<"usr"> = "usr_01j9z3k4m5n6p7q8r9s0t1v2w4";
const ROOT_ID: PublicId<"scp"> = "scp_01j9z3k4m5n6p7q8r9s0t1v2w1";

const clock: Clock = { now: () => new Date("2026-11-30T09:00:00Z") } as Clock;

/** A user actor. */
const user = (id: PublicId<"usr">): Actor => ({ kind: ActorKind.User, id, realm: Realm.Staff });

/** A container binding `bindings` by token. */
function containerOf(bindings: ReadonlyMap<unknown, unknown>): Container {
  return {
    has: (token: unknown) => bindings.has(token),
    get: (token: unknown) => bindings.get(token),
  } as unknown as Container;
}

describe(seedDevOwner, () => {
  it("gives the dev user owner at the root through the production decision point, and no one else", async () => {
    const store = new MemoryPolicySnapshotStoreDriver();
    const pdp = new PolicyDecisionPointService(new StorePolicySourceDriver(store), clock);
    expect(await pdp.check(user(DEV), "note.create")).toBe(false);
    expect(await seedDevOwner(containerOf(new Map([[PolicySnapshotStore, store]])), DEV)).toBe(
      true,
    );
    for (const permission of ["note.create", "note.read", "orders.order.cancel"])
      expect(await pdp.check(user(DEV), permission)).toBe(true);
    // a grant at the root covers the nodes below it
    const below = { scope: { id: ROOT_ID, path: "platform.acme" } };
    expect(await pdp.check(user(DEV), "note.create", below)).toBe(true);
    expect(await pdp.check(user(OTHER), "note.create")).toBe(false);
    const snapshot = await store.read(DEV);
    expect(snapshot?.grants).toEqual([
      { role: "owner", scope: expect.objectContaining({ path: "platform" }) },
    ]);
  });

  it("grants at ScopeConfig.root with the tree's node id", async () => {
    const store = new MemoryPolicySnapshotStoreDriver();
    const config = Object.assign(Object.create(ScopeConfig.prototype) as ScopeConfig, {
      root: "acme",
    });
    const tree = new MemoryScopeTreeDriver().seed([
      { id: ROOT_ID, path: "acme", level: "platform", name: "Acme" },
    ]);
    const container = containerOf(
      new Map<unknown, unknown>([
        [PolicySnapshotStore, store],
        [ScopeConfig, config],
        [ScopeTree, tree],
      ]),
    );
    expect(await seedDevOwner(container, DEV)).toBe(true);
    expect((await store.read(DEV))?.grants).toEqual([
      { role: "owner", scope: { id: ROOT_ID, path: "acme" } },
    ]);
  });

  it("never replaces a held snapshot, and writes nothing without a store", async () => {
    const store = new MemoryPolicySnapshotStoreDriver();
    const held = { version: 7, grants: [], roles: {}, denies: [], visibility: [] };
    await store.write(DEV, held);
    expect(await seedDevOwner(containerOf(new Map([[PolicySnapshotStore, store]])), DEV)).toBe(
      false,
    );
    expect(await store.read(DEV)).toEqual(held);
    expect(await seedDevOwner(containerOf(new Map()), DEV)).toBe(false);
  });
});
