/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveRequestScope`: the chain runs inside one scope session over exactly the caller's
 *          grants, so a token's scope resolves inside a grant, a caller with one grant resolves to it, a caller with
 *          several needs a header inside them, and nothing outside the grants is ever answered: tenant B's user never
 *          reaches tenant A by header or by claim, a caller with no grant reaches nothing (not even the root), and an
 *          unresolved request is the `scope_unresolved` refusal. Every answer is checked in code: inside a grant (also
 *          with no database and on a connection that bypasses row security, review M1) and inside the caller's
 *          verified scope (a member with a platform-level grant stays in its tenant, review M2); a grant whose node
 *          moved never opens a session on its stale path (review L1), and its old path never resolves to the node
 *          that took it over (R2); an answer's id must be the tree's node at its path (R3); a header that does not
 *          resolve to exactly its node is refused, never dropped and served elsewhere (R1).
 * Boundary: test only; the steps are the real chain over a memory tree that applies the row security of
 *           `scope.scope_nodes` (a node is visible only at or below a path the open session grants), and a stand-in
 *           database that records each session's paths. The Postgres policy itself is tested in `./node`'s
 *           migration and tree tests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0327 (decision 7 and its amendment of 2026-12-05);
 *                     `.agents/rules/tenancy.md` (points 3 and 4); security-tenancy-isolation-test.
 */
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { isRefusal } from "@stackra/errors";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { ScopeConfig } from "#config/scope.config";
import { GrantedScopes, ScopeResolver } from "#contracts/index";
import type { ScopeEntry } from "#contracts/index";
import { ChainScopeResolverDriver } from "#core/drivers/chain-scope-resolver.driver";
import { MemoryScopeTreeDriver } from "#core/drivers/memory-scope-tree.driver";
import { ScopeUnresolvedError } from "#core/errors/scope-unresolved.error";
import { resolveRequestScope } from "#node/functions/resolve-request-scope.function";

const ROOT: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w0",
  path: "platform",
  level: "platform",
  name: "Platform",
};
const ACME: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wa",
  path: "platform.acme",
  level: "product",
  name: "Acme",
};
const ACME_RIYADH: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wb",
  path: "platform.acme.riyadh",
  level: "store",
  name: "Riyadh",
};
const GLOBEX: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wc",
  path: "platform.globex",
  level: "product",
  name: "Globex",
};

/** A user of `id`, claiming `scopeId` when its token named one. */
const user = (id: string, scopeId?: ScopeRef["id"]): Actor => ({
  kind: ActorKind.User,
  id: `usr_01j9z3k4m5n6p7q8r9s0t1v2w${id}`,
  realm: Realm.Staff,
  ...(scopeId === undefined ? {} : { scopeId }),
});

/** Tenant A's user whose token names tenant A, granted there. */
const A_USER = user("1", ACME.id);
/** Tenant B's user whose token names tenant B, granted there. */
const B_USER = user("2", GLOBEX.id);
/** A user whose token names no scope, granted in tenant A only. */
const ONE_GRANT = user("3");
/** A user whose token names no scope, granted in tenant A and tenant B. */
const TWO_GRANTS = user("4");
/** A user granted nothing. */
const NO_GRANT = user("5");
/** A user whose verified scope is tenant A but who holds grants in tenant B only. */
const CLAIM_OUTSIDE_GRANTS = user("6", ACME.id);
/** Tenant A's member whose snapshot holds a platform-level grant (support staff who is also a member). */
const SUPPORT = user("7", ACME.id);
/** A user whose one grant names Acme's node at a path the tree has since moved it from. */
const STALE = user("8");
/** Tenant A's member whose token names Acme but who is granted only at Acme's Riyadh branch. */
const BRANCH_MEMBER = user("9", ACME.id);

/** The grants of each caller, by its id. */
const GRANTS: ReadonlyMap<string, readonly ScopeRef[]> = new Map([
  [A_USER.id, [ACME]],
  [B_USER.id, [GLOBEX]],
  [ONE_GRANT.id, [ACME]],
  [TWO_GRANTS.id, [ACME, GLOBEX]],
  [CLAIM_OUTSIDE_GRANTS.id, [GLOBEX]],
  [SUPPORT.id, [ROOT]],
  [STALE.id, [{ id: ACME.id, path: "platform.acme_old" }]],
  [BRANCH_MEMBER.id, [ACME_RIYADH]],
]);

class TableGrantsDriver extends Driver(GrantedScopes) {
  async of(actor: Actor): Promise<readonly ScopeRef[]> {
    return GRANTS.get(actor.id) ?? [];
  }
}

/** The paths each session granted, in order, and the paths of the one open now (none: outside every session). */
const sessions: { opened: (readonly string[])[]; open: readonly string[] | undefined } = {
  opened: [],
  open: undefined,
};

/** A database that records each scope session's paths and runs its work inside it. */
class SessionDatabase extends Database {
  em(): ReturnType<Database["em"]> {
    throw new Error("not used");
  }

  transaction<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }

  async withScope<T>(scopes: ScopeRef | readonly ScopeRef[], work: () => Promise<T>): Promise<T> {
    const paths = ("path" in scopes ? [scopes] : scopes).map((scope) => scope.path);
    sessions.opened.push(paths);
    sessions.open = paths;
    try {
      return await work();
    } finally {
      sessions.open = undefined;
    }
  }

  async close(): Promise<void> {
    await Promise.resolve();
  }
}

/** The tree under `scope.scope_nodes`' row security: no node outside a session, only granted subtrees inside one. */
class RowSecureTree extends MemoryScopeTreeDriver {
  override async node(id: ScopeEntry["id"]): Promise<ScopeEntry | undefined> {
    const node = await super.node(id);
    return node !== undefined && shows(node.path) ? node : undefined;
  }

  override async byPath(path: string): Promise<ScopeEntry | undefined> {
    const node = await super.byPath(path);
    return node !== undefined && shows(node.path) ? node : undefined;
  }
}

/** Whether the open session's row security shows `path`. */
function shows(path: string): boolean {
  return (sessions.open ?? []).some((open) => path === open || path.startsWith(`${open}.`));
}

const tree = new RowSecureTree().seed([ROOT, ACME, ACME_RIYADH, GLOBEX]);
const granted = new TableGrantsDriver();
const resolver = new ChainScopeResolverDriver(tree, granted, buildConfig(ScopeConfig));
const database = new SessionDatabase();
const ports = { resolver, granted, tree, database };

/** The refusal `work` rejects with, or undefined when it resolves. */
async function refusalOf(work: Promise<unknown>): Promise<unknown> {
  return work.then(
    () => undefined,
    (error: unknown) => error,
  );
}

beforeEach(() => {
  sessions.opened = [];
  sessions.open = undefined;
});

describe(resolveRequestScope, () => {
  it("resolves a bearer's scope claim inside the caller's grants, in one session over them", async () => {
    await expect(resolveRequestScope({ actor: A_USER }, ports)).resolves.toEqual({
      id: ACME.id,
      path: ACME.path,
    });
    // the rolled-back read of the grants' current nodes over the root label (R2), the grants session, then the
    // rolled-back read of the caller's own node over the root label (rule 2)
    expect(sessions.opened).toEqual([[ROOT.path], [ACME.path], [ROOT.path]]);
    // the scope path claim itself, when a transport has it, resolves the same
    await expect(resolveRequestScope({ actor: A_USER, claim: ACME.path }, ports)).resolves.toEqual({
      id: ACME.id,
      path: ACME.path,
    });
  });

  it("resolves a bearer with no scope claim to the one scope its principal holds grants in", async () => {
    await expect(resolveRequestScope({ actor: ONE_GRANT }, ports)).resolves.toEqual({
      id: ACME.id,
      path: ACME.path,
    });
  });

  it("takes an explicit choice among several grants only when a grant covers it", async () => {
    await expect(
      resolveRequestScope({ actor: TWO_GRANTS, header: GLOBEX.path }, ports),
    ).resolves.toEqual({ id: GLOBEX.id, path: GLOBEX.path });
    await expect(
      resolveRequestScope({ actor: TWO_GRANTS, header: ACME_RIYADH.path }, ports),
    ).resolves.toEqual({ id: ACME_RIYADH.id, path: ACME_RIYADH.path });
    // with no choice there is nothing to pick from: the root is not granted, so it is not visible either
    const refused = await refusalOf(resolveRequestScope({ actor: TWO_GRANTS }, ports));
    expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
  });

  it("refuses a forged scope choice outside every grant instead of widening to it", async () => {
    for (const header of [ROOT.path, "platform.initech", "platform.*", ""]) {
      const refused = await refusalOf(resolveRequestScope({ actor: TWO_GRANTS, header }, ports));
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
  });

  it("never lets tenant B's user reach tenant A, by header or by claim", async () => {
    // a header naming tenant A is refused, never dropped and served in tenant B (review R1)
    for (const header of [ACME.path, ACME_RIYADH.path, ` ${ACME.path} `]) {
      const refused = await refusalOf(resolveRequestScope({ actor: B_USER, header }, ports));
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
    // tenant A's path as a claim is hidden too, so the caller still lands in its own grant
    await expect(resolveRequestScope({ actor: B_USER, claim: ACME.path }, ports)).resolves.toEqual({
      id: GLOBEX.id,
      path: GLOBEX.path,
    });
    // a verified scope outside every grant: the caller's grant in tenant B is outside its own verified scope, so the
    // answer is refused rather than run in another tenant (review M2)
    const outside = await refusalOf(resolveRequestScope({ actor: CLAIM_OUTSIDE_GRANTS }, ports));
    expect(isRefusal(outside, ScopeUnresolvedError)).toBe(true);
    expect(sessions.opened.every((paths) => !paths.includes(ACME.path))).toBe(true);
  });

  it("refuses a caller with no grant, even with a claim, a header or a root in the tree", async () => {
    for (const request of [
      { actor: NO_GRANT },
      { actor: NO_GRANT, header: ROOT.path },
      { actor: { ...NO_GRANT, scopeId: ACME.id } },
    ]) {
      const refused = await refusalOf(resolveRequestScope(request, ports));
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
    expect(sessions.opened.every((paths) => paths.length === 0)).toBe(true);
  });

  it("checks every answer against the grants in code without a database, where no row security bounds it", async () => {
    const memory = new MemoryScopeTreeDriver().seed([ROOT, ACME, GLOBEX]);
    const plain = new ChainScopeResolverDriver(memory, granted, buildConfig(ScopeConfig));
    const bare = { resolver: plain, granted, tree: memory };
    await expect(resolveRequestScope({ actor: B_USER }, bare)).resolves.toEqual({
      id: GLOBEX.id,
      path: GLOBEX.path,
    });
    // the root is in the tree and nothing hides it, but no grant covers it: refused, never the root (review M1)
    for (const request of [
      { actor: NO_GRANT },
      { actor: TWO_GRANTS },
      { actor: CLAIM_OUTSIDE_GRANTS },
      { actor: STALE },
    ]) {
      const refused = await refusalOf(resolveRequestScope(request, bare));
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
    expect(sessions.opened).toEqual([]);
  });

  it("checks every answer in code on a connection that bypasses row security", async () => {
    // a superuser-style session: the database opens the session, but the tree shows every node inside it
    const visible = new MemoryScopeTreeDriver().seed([ROOT, ACME, GLOBEX]);
    const bypassed = {
      resolver: new ChainScopeResolverDriver(visible, granted, buildConfig(ScopeConfig)),
      granted,
      tree: visible,
      database,
    };
    for (const request of [
      { actor: NO_GRANT },
      { actor: NO_GRANT, header: ROOT.path },
      { actor: TWO_GRANTS },
      { actor: CLAIM_OUTSIDE_GRANTS },
    ]) {
      const refused = await refusalOf(resolveRequestScope(request, bypassed));
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
    await expect(
      resolveRequestScope({ actor: TWO_GRANTS, header: GLOBEX.path }, bypassed),
    ).resolves.toEqual({ id: GLOBEX.id, path: GLOBEX.path });
  });

  it("keeps a member with a platform-level grant inside its own tenant (review M2)", async () => {
    await expect(resolveRequestScope({ actor: SUPPORT }, ports)).resolves.toEqual({
      id: ACME.id,
      path: ACME.path,
    });
    await expect(
      resolveRequestScope({ actor: SUPPORT, header: ACME_RIYADH.path }, ports),
    ).resolves.toEqual({ id: ACME_RIYADH.id, path: ACME_RIYADH.path });
    // its root grant covers Globex and the root, but its token names Acme: both refused, never run elsewhere
    for (const header of [GLOBEX.path, ROOT.path]) {
      const refused = await refusalOf(resolveRequestScope({ actor: SUPPORT, header }, ports));
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    }
  });

  it("keeps a member granted at a branch of its tenant in that branch, though the session hides the tenant", async () => {
    await expect(resolveRequestScope({ actor: BRANCH_MEMBER }, ports)).resolves.toEqual({
      id: ACME_RIYADH.id,
      path: ACME_RIYADH.path,
    });
    // a header above its grant is refused, never accepted and never moved to the branch (review R1)
    const above = await refusalOf(
      resolveRequestScope({ actor: BRANCH_MEMBER, header: ACME.path }, ports),
    );
    expect(isRefusal(above, ScopeUnresolvedError)).toBe(true);
    // its own branch, named, is served
    await expect(
      resolveRequestScope({ actor: BRANCH_MEMBER, header: ACME_RIYADH.path }, ports),
    ).resolves.toEqual({ id: ACME_RIYADH.id, path: ACME_RIYADH.path });
  });

  it("never opens a session on a grant's stale path after its node moved (review L1, R2)", async () => {
    const refused = await refusalOf(resolveRequestScope({ actor: STALE }, ports));
    expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
    expect(sessions.opened.flat()).not.toContain("platform.acme_old");
  });

  it("never resolves a moved node's old path to the node that took it over (review R2)", async () => {
    // the snapshot still grants MOVED at its old path, where SUCCESSOR now sits; MOVED itself sits elsewhere now
    const moved: ScopeEntry = {
      id: "scp_01j9z3k4m5n6p7q8r9s0t1v2m1",
      path: "platform.moved_new",
      level: "product",
      name: "Moved",
    };
    const successor: ScopeEntry = {
      id: "scp_01j9z3k4m5n6p7q8r9s0t1v2m2",
      path: "platform.moved_old",
      level: "product",
      name: "Successor",
    };
    class StaleGrantsDriver extends Driver(GrantedScopes) {
      async of(): Promise<readonly ScopeRef[]> {
        return [{ id: moved.id, path: successor.path }];
      }
    }
    const stale = new StaleGrantsDriver();
    const caller = user("10");
    for (const [label, nodes, db] of [
      ["row security", new RowSecureTree().seed([ROOT, moved, successor]), database],
      ["no database", new MemoryScopeTreeDriver().seed([ROOT, moved, successor]), undefined],
    ] as const) {
      const chain = new ChainScopeResolverDriver(nodes, stale, buildConfig(ScopeConfig));
      const these = {
        resolver: chain,
        granted: stale,
        tree: nodes,
        ...(db === undefined ? {} : { database: db }),
      };
      const refused = await refusalOf(
        resolveRequestScope({ actor: caller, header: successor.path }, these),
      );
      expect(isRefusal(refused, ScopeUnresolvedError), label).toBe(true);
    }
  });

  it("refuses a host resolver's answer that pairs an id with another node's path (review R3)", async () => {
    class MismatchedScopeResolverDriver extends Driver(ScopeResolver) {
      async resolve(): Promise<ScopeRef | undefined> {
        return { id: GLOBEX.id, path: ACME.path };
      }
    }
    const refused = await refusalOf(
      resolveRequestScope(
        { actor: ONE_GRANT },
        { ...ports, resolver: new MismatchedScopeResolverDriver() },
      ),
    );
    expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
  });

  it("refuses when a host's resolver answers no scope", async () => {
    class SilentScopeResolverDriver extends Driver(ScopeResolver) {
      async resolve(): Promise<ScopeRef | undefined> {
        return undefined;
      }
    }
    const refused = await refusalOf(
      resolveRequestScope(
        { actor: A_USER },
        { ...ports, resolver: new SilentScopeResolverDriver() },
      ),
    );
    expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
  });
});
