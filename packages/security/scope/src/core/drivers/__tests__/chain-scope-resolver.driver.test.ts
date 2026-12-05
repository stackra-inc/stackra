/**
 * Stackra file contract:
 * Purpose: unit tests of `ChainScopeResolverDriver`: the order of ADR 0327 decision 7 and its amendment of 2026-12-05
 *          (a granted header wins over the claim, the claim over the grant step, the caller's one granted scope over
 *          the root, the root when none answers, a dropped header falls through), the `scope_unresolved` refusal when
 *          no step answers, and a host override that places a step before the root.
 * Boundary: test only; the chain builds the real steps over the memory tree and a stand-in grant driver. The memory
 *           tree has no row security, so the root here answers any caller; `resolveRequestScope` tests the bound.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0306 (overrides).
 */
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { ScopeConfig } from "#config/scope.config";
import { GrantedScopes, ScopeResolver } from "#contracts/index";
import type { ScopeEntry, ScopeRequest, ScopeTree } from "#contracts/index";
import {
  ChainScopeResolverDriver,
  ChainScopeResolverDriver as BaseChainScopeResolverDriver,
} from "#core/drivers/chain-scope-resolver.driver";
import { MemoryScopeTreeDriver } from "#core/drivers/memory-scope-tree.driver";
import { ScopeUnresolvedError } from "#core/errors/scope-unresolved.error";

const ROOT: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w0",
  path: "platform",
  level: "platform",
  name: "Platform",
};
const ACME: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1",
  path: "platform.acme",
  level: "product",
  name: "Acme",
};
const OTHER: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w3",
  path: "platform.other",
  level: "product",
  name: "Other",
};

/** Acme as the grant step answers it: the grant's own reference, without the node's level and name. */
const ACME_REF: ScopeRef = { id: ACME.id, path: ACME.path };

/** A caller granted Acme only. */
const actor: Actor = {
  kind: ActorKind.User,
  id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w1",
  realm: Realm.Platform,
};

/** A caller granted both the root and Acme, so the grant step cannot pick one. */
const operator: Actor = {
  kind: ActorKind.User,
  id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w2",
  realm: Realm.Platform,
};

/** Acme for `actor`, the root and Acme for `operator`, nothing for anyone else. */
class AcmeGrantsDriver extends Driver(GrantedScopes) {
  async of(caller: Actor): Promise<readonly ScopeRef[]> {
    if (caller.id === actor.id) return [ACME];
    return caller.id === operator.id ? [ROOT, ACME] : [];
  }
}

/** A step another package contributes: answers OTHER when the request carries no claim. */
class ContributedScopeResolverDriver extends Driver(ScopeResolver) {
  async resolve(request: ScopeRequest): Promise<ScopeRef | undefined> {
    return request.claim === undefined ? OTHER : undefined;
  }
}

/** The chain's three inputs over `entries`, in the constructor's order. */
function inputsOver(entries: readonly ScopeEntry[]) {
  return [
    new MemoryScopeTreeDriver().seed(entries),
    new AcmeGrantsDriver(),
    buildConfig(ScopeConfig),
  ] as const;
}

/** A host override that asks the contributed step before the root. */
class OverriddenChainScopeResolverDriver extends BaseChainScopeResolverDriver {
  private readonly contributed: ContributedScopeResolverDriver;

  constructor(
    tree: ScopeTree,
    granted: GrantedScopes,
    config: ScopeConfig,
    contributed: ContributedScopeResolverDriver,
  ) {
    super(tree, granted, config);
    this.contributed = contributed;
  }

  protected override steps(): readonly ScopeResolver[] {
    const steps = super.steps();
    return [...steps.slice(0, -1), this.contributed, ...steps.slice(-1)];
  }
}

describe(ChainScopeResolverDriver, () => {
  const chain = new ChainScopeResolverDriver(...inputsOver([ROOT, ACME, OTHER]));

  it("is a ScopeResolver", () => {
    expect(chain).toBeInstanceOf(ScopeResolver);
  });

  it("asks the header, then the claim, then the one granted scope, then the root", async () => {
    await expect(
      chain.resolve({ actor, header: "platform.acme", claim: "platform.other" }),
    ).resolves.toBe(ACME);
    await expect(chain.resolve({ actor, claim: "platform.other" })).resolves.toBe(OTHER);
    await expect(chain.resolve({ actor })).resolves.toEqual(ACME_REF);
    await expect(chain.resolve({ actor: operator })).resolves.toBe(ROOT);
  });

  it("falls through a dropped header", async () => {
    await expect(chain.resolve({ actor, header: "platform.other" })).resolves.toEqual(ACME_REF);
    await expect(chain.resolve({ actor: operator, header: "platform.missing" })).resolves.toBe(
      ROOT,
    );
    await expect(
      chain.resolve({ actor, header: "platform.other", claim: "platform.acme" }),
    ).resolves.toBe(ACME);
  });

  it("lets a caller with several grants choose one of them with the header", async () => {
    await expect(chain.resolve({ actor: operator, header: "platform.acme" })).resolves.toBe(ACME);
    // the root grant covers OTHER too, so the header may name it
    await expect(chain.resolve({ actor: operator, header: "platform.other" })).resolves.toBe(OTHER);
  });

  it("refuses scope_unresolved when no step answers", async () => {
    const empty = new ChainScopeResolverDriver(...inputsOver([]));
    const stranger: Actor = { ...actor, id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w9" };
    const refused = await empty.resolve({ actor: stranger }).catch((error: unknown) => error);
    expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
  });

  it("takes a contributed step before the root in a host override", async () => {
    const overridden = new OverriddenChainScopeResolverDriver(
      ...inputsOver([ROOT, ACME, OTHER]),
      new ContributedScopeResolverDriver(),
    );
    await expect(overridden.resolve({ actor: operator })).resolves.toBe(OTHER);
    await expect(overridden.resolve({ actor })).resolves.toEqual(ACME_REF);
    await expect(overridden.resolve({ actor, header: "platform.acme" })).resolves.toBe(ACME);
  });
});
