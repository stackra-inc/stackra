/**
 * Stackra file contract:
 * Purpose: unit tests of `GrantScopeResolverDriver`: a caller with grants in exactly one scope resolves to that scope
 *          (a copy of the grant's reference, counted by node so a repeated grant is still one); a caller with no grant
 *          and one with grants in several scopes pass the request on (`undefined`), so the chain never picks one for
 *          it; a grant whose node the tree holds at another path (moved since the snapshot) or does not show passes on
 *          (review L1); the header and the claim are not its input.
 * Boundary: test only; the grants are a stand-in driver keyed by the caller's id, the tree the memory driver.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0327 (decision 7 and its amendment of 2026-12-05: the grant step).
 */
import { Driver } from "@stackra/container";
import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { GrantedScopes, ScopeResolver } from "#contracts/index";
import { GrantScopeResolverDriver } from "#core/drivers/grant-scope-resolver.driver";
import { MemoryScopeTreeDriver } from "#core/drivers/memory-scope-tree.driver";

const ACME: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1", path: "platform.acme" };
const GLOBEX: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w2", path: "platform.globex" };

/** A user of `id`. */
const user = (id: string): Actor => ({
  kind: ActorKind.User,
  id: `usr_01j9z3k4m5n6p7q8r9s0t1v2w${id}`,
  realm: Realm.Staff,
});

/** One grant, a repeated grant, two scopes, and none, by the caller's last id character. */
class KeyedGrantsDriver extends Driver(GrantedScopes) {
  async of(actor: Actor): Promise<readonly ScopeRef[]> {
    const grants: Readonly<Record<string, readonly ScopeRef[]>> = {
      "1": [ACME],
      "2": [ACME, { ...ACME }],
      "3": [ACME, GLOBEX],
      "5": [{ id: ACME.id, path: "platform.acme_old" }],
    };
    return grants[actor.id.slice(-1)] ?? [];
  }
}

const tree = new MemoryScopeTreeDriver().seed([
  { ...ACME, level: "product", name: "Acme" },
  { ...GLOBEX, level: "product", name: "Globex" },
]);
const step = new GrantScopeResolverDriver(new KeyedGrantsDriver(), tree);

describe(GrantScopeResolverDriver, () => {
  it("is a ScopeResolver", () => {
    expect(step).toBeInstanceOf(ScopeResolver);
  });

  it("resolves the one scope the caller holds grants in", async () => {
    await expect(step.resolve({ actor: user("1") })).resolves.toEqual(ACME);
    await expect(step.resolve({ actor: user("2") })).resolves.toEqual(ACME);
  });

  it("passes a caller with grants in several scopes, so the client must choose one", async () => {
    await expect(step.resolve({ actor: user("3") })).resolves.toBeUndefined();
  });

  it("passes a caller with no grant", async () => {
    await expect(step.resolve({ actor: user("4") })).resolves.toBeUndefined();
  });

  it("reads neither the header nor the claim", async () => {
    await expect(
      step.resolve({ actor: user("1"), header: "platform.globex", claim: "platform.globex" }),
    ).resolves.toEqual(ACME);
  });

  it("passes a grant whose node the tree holds at another path now, never its stale path (review L1)", async () => {
    await expect(step.resolve({ actor: user("5") })).resolves.toBeUndefined();
  });

  it("passes a grant whose node the tree does not show", async () => {
    const empty = new GrantScopeResolverDriver(
      new KeyedGrantsDriver(),
      new MemoryScopeTreeDriver().seed([]),
    );
    await expect(empty.resolve({ actor: user("1") })).resolves.toBeUndefined();
  });
});
