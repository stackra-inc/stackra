/**
 * Stackra file contract:
 * Purpose: unit tests of `seedDevOwner`: the dev user gets owner at the scope root through the production path (the
 *          store-backed `PolicySource` and the decision point), so it holds any permission at the root and below while
 *          another user still holds nothing; the root is the one the boot seeded when it passes one, else
 *          `ScopeConfig.root` with the tree's node id when the tree has it; a held snapshot is never replaced (a
 *          restart, a real IAM event), except this seed's own grant at a root id the tree no longer holds, rewritten at
 *          the next version once the root is known (STA-3274); no store bound writes nothing (STA-2810); with the dev
 *          scope the boot seeded, a second snapshot in that scope's partition holds owner at the dev scope only, which
 *          a caller acting in the dev scope reaches through the decision point and nowhere above it, or, given only the
 *          dev scope's id (no scope tree), owner at the root in that partition (STA-2829).
 * Boundary: test only; memory drivers and a minimal container stand-in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0208 (decisions 1 to 4); ADR 0132 (decision 5); STA-2810; STA-2829.
 */
import type { Container } from "@stackra/container";
import { type Actor, ActorKind, type Clock, type PublicId, Realm } from "@stackra/contracts";
import { MemoryScopeTreeDriver, ScopeConfig } from "@stackra/scope";
import { ScopeTree } from "@stackra/scope/contracts";
import { describe, expect, it } from "@stackra/testing";

import { PolicySnapshotStore } from "#contracts/index";
import type { PolicySnapshot } from "#contracts/index";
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

  it("grants at the root node the boot seeded, so a served call finds the grant's node (STA-3274)", async () => {
    const store = new MemoryPolicySnapshotStoreDriver();
    const root = { id: ROOT_ID, path: "platform" };
    expect(
      await seedDevOwner(containerOf(new Map([[PolicySnapshotStore, store]])), DEV, root),
    ).toBe(true);
    const snapshot = await store.read(DEV);
    expect(snapshot?.version).toBe(1);
    expect(snapshot?.grants).toEqual([{ role: "owner", scope: root }]);
  });

  it("rewrites its own grant at a stale root id once the root is known, and only then (STA-3274)", async () => {
    const store = new MemoryPolicySnapshotStoreDriver();
    const container = containerOf(new Map([[PolicySnapshotStore, store]]));
    // a dev database seeded before its root node existed: the grant names a stand-in id
    expect(await seedDevOwner(container, DEV)).toBe(true);
    const stale = await store.read(DEV);
    expect(stale?.grants[0]?.scope.id).not.toBe(ROOT_ID);
    // a stand-in id again (no root known) never rewrites it
    expect(await seedDevOwner(container, DEV)).toBe(false);
    expect(await store.read(DEV)).toEqual(stale);
    // the boot's seeded root replaces it at the next version
    expect(await seedDevOwner(container, DEV, { id: ROOT_ID, path: "platform" })).toBe(true);
    const repaired = await store.read(DEV);
    expect(repaired?.version).toBe(2);
    expect(repaired?.grants).toEqual([{ role: "owner", scope: { id: ROOT_ID, path: "platform" } }]);
    // a grant at the root node itself, or any other snapshot, stays
    expect(await seedDevOwner(container, DEV, { id: ROOT_ID, path: "platform" })).toBe(false);
    const other = new MemoryPolicySnapshotStoreDriver();
    const held = {
      version: 3,
      grants: [
        { role: "owner", scope: { id: ROOT_ID, path: "platform" } },
        { role: "viewer", scope: { id: ROOT_ID, path: "platform" } },
      ],
      roles: {},
      denies: [],
      visibility: [],
    };
    await other.write(DEV, held);
    const elsewhere = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w9" as const, path: "platform" };
    expect(
      await seedDevOwner(containerOf(new Map([[PolicySnapshotStore, other]])), DEV, elsewhere),
    ).toBe(false);
    expect(await other.read(DEV)).toEqual(held);
    // the seed's own shape with a deny added is someone's change, and stays
    const changed = new MemoryPolicySnapshotStoreDriver();
    const denied = {
      version: 1,
      grants: [{ role: "owner", scope: { id: elsewhere.id, path: "platform" } }],
      roles: { owner: ["*"] },
      denies: [{ permission: "note.delete" }],
      visibility: [],
    } as unknown as PolicySnapshot;
    await changed.write(DEV, denied);
    expect(
      await seedDevOwner(containerOf(new Map([[PolicySnapshotStore, changed]])), DEV, {
        id: ROOT_ID,
        path: "platform",
      }),
    ).toBe(false);
    expect(await changed.read(DEV)).toEqual(denied);
  });

  it("holds owner at the dev scope in its own partition, beside the root's (STA-2829)", async () => {
    const store = new MemoryPolicySnapshotStoreDriver();
    const container = containerOf(new Map([[PolicySnapshotStore, store]]));
    const root = { id: ROOT_ID, path: "platform" };
    const dev = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w5" as const, path: "platform.dev" };
    expect(await seedDevOwner(container, DEV, root, dev)).toBe(true);
    expect((await store.read(DEV))?.grants).toEqual([{ role: "owner", scope: root }]);
    expect((await store.read(DEV, dev.id))?.grants).toEqual([{ role: "owner", scope: dev }]);
    // the dev token's caller acts in the dev scope: owner there and below, never above it
    const pdp = new PolicyDecisionPointService(new StorePolicySourceDriver(store), clock);
    const member: Actor = { ...user(DEV), scopeId: dev.id };
    expect(await pdp.check(member, "note.create", { scope: dev })).toBe(true);
    const branch = { id: dev.id, path: "platform.dev.shop" };
    expect(await pdp.check(member, "note.create", { scope: branch })).toBe(true);
    expect(await pdp.check(member, "note.create", { scope: root })).toBe(false);
    // a second boot keeps both
    expect(await seedDevOwner(container, DEV, root, dev)).toBe(false);
    expect((await store.read(DEV, dev.id))?.version).toBe(1);
  });

  it("holds owner at the root in the dev scope's partition when the service has no scope tree (STA-2829)", async () => {
    const store = new MemoryPolicySnapshotStoreDriver();
    const container = containerOf(new Map([[PolicySnapshotStore, store]]));
    const id = "scp_01j9z3k4m5n6p7q8r9s0t1v2w5" as const;
    expect(await seedDevOwner(container, DEV, undefined, id)).toBe(true);
    const own = await store.read(DEV, id);
    expect(own?.grants).toEqual([
      { role: "owner", scope: expect.objectContaining({ path: "platform" }) },
    ]);
    const pdp = new PolicyDecisionPointService(new StorePolicySourceDriver(store), clock);
    expect(await pdp.check({ ...user(DEV), scopeId: id }, "note.create")).toBe(true);
  });
});
