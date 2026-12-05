/**
 * Stackra file contract:
 * Purpose: unit tests of `ClaimScopeResolverDriver`: the token's scope path claim resolves to its node; with no path
 *          claim, the scope id the verified actor carries resolves to its node (a user's own, an agent's own, else the
 *          user it acts for); a malformed claim, a claim for a missing node, a claim beside a usable actor id, an id that
 *          is not a scope id and an id with no node pass the request on (`undefined`); the header is not its input.
 * Boundary: test only; the tree is the memory driver.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0327 (decision 7 and its amendment of 2026-12-05).
 */
import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { ScopeResolver } from "#contracts/index";
import type { ScopeEntry } from "#contracts/index";
import { ClaimScopeResolverDriver } from "#core/drivers/claim-scope-resolver.driver";
import { MemoryScopeTreeDriver } from "#core/drivers/memory-scope-tree.driver";

const ACME: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1",
  path: "platform.acme",
  level: "product",
  name: "Acme",
};
const GLOBEX: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w2",
  path: "platform.globex",
  level: "product",
  name: "Globex",
};

const AGENT: Actor = { kind: ActorKind.Agent, id: "agt_01j9z3k4m5n6p7q8r9s0t1v2w1" };

/** A tenant user whose token named Acme: `actorOf` set its `scopeId` from that claim. */
const ACME_USER: Actor = {
  kind: ActorKind.User,
  id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w1",
  realm: Realm.Staff,
  scopeId: ACME.id,
};

const step = new ClaimScopeResolverDriver(new MemoryScopeTreeDriver().seed([ACME, GLOBEX]));

describe(ClaimScopeResolverDriver, () => {
  it("is a ScopeResolver", () => {
    expect(step).toBeInstanceOf(ScopeResolver);
  });

  it("resolves the claim's node", async () => {
    await expect(step.resolve({ actor: AGENT, claim: "platform.acme" })).resolves.toBe(ACME);
  });

  it("passes without a usable claim, and ignores the header", async () => {
    await expect(step.resolve({ actor: AGENT })).resolves.toBeUndefined();
    await expect(step.resolve({ actor: AGENT, claim: "platform.ACME" })).resolves.toBeUndefined();
    await expect(step.resolve({ actor: AGENT, claim: "platform.other" })).resolves.toBeUndefined();
    await expect(step.resolve({ actor: AGENT, header: "platform.acme" })).resolves.toBeUndefined();
  });

  it("resolves the verified actor's own scope id when the request carries no path claim", async () => {
    await expect(step.resolve({ actor: ACME_USER })).resolves.toBe(ACME);
    // the header is never this step's input, even when it names another scope
    await expect(step.resolve({ actor: ACME_USER, header: "platform.globex" })).resolves.toBe(ACME);
  });

  it("reads an agent's scope from the user it acts for when it has none of its own", async () => {
    await expect(step.resolve({ actor: { ...AGENT, onBehalfOf: ACME_USER } })).resolves.toBe(ACME);
  });

  it("never falls back to the actor's id beside a path claim it cannot use", async () => {
    await expect(step.resolve({ actor: ACME_USER, claim: "platform.*" })).resolves.toBeUndefined();
    await expect(
      step.resolve({ actor: ACME_USER, claim: "platform.missing" }),
    ).resolves.toBeUndefined();
  });

  it("passes an actor id that is not a scope id, or names no node", async () => {
    await expect(
      step.resolve({ actor: { ...ACME_USER, scopeId: "usr_01j9z3k4m5n6p7q8r9s0t1v2w9" } }),
    ).resolves.toBeUndefined();
    await expect(
      step.resolve({ actor: { ...ACME_USER, scopeId: "scp_01j9z3k4m5n6p7q8r9s0t1v2w9" } }),
    ).resolves.toBeUndefined();
  });
});
