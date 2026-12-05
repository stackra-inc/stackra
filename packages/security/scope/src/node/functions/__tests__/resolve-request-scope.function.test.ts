/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveRequestScope`: the chain runs inside one scope session over exactly the caller's
 *          grants, so a token's scope resolves inside a grant, a caller with one grant resolves to it, a caller with
 *          several needs a header inside them, and nothing outside the grants is ever answered: tenant B's user never
 *          reaches tenant A by header or by claim, a caller with no grant reaches nothing (not even the root), and an
 *          unresolved request is the `scope_unresolved` refusal. Without a database the chain runs as it is.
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

/** The grants of each caller, by its id. */
const GRANTS: ReadonlyMap<string, readonly ScopeRef[]> = new Map([
  [A_USER.id, [ACME]],
  [B_USER.id, [GLOBEX]],
  [ONE_GRANT.id, [ACME]],
  [TWO_GRANTS.id, [ACME, GLOBEX]],
  [CLAIM_OUTSIDE_GRANTS.id, [GLOBEX]],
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
const ports = { resolver, granted, database };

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
    expect(sessions.opened).toEqual([[ACME.path]]);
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
    for (const header of [ACME.path, ACME_RIYADH.path, ` ${ACME.path} `]) {
      await expect(resolveRequestScope({ actor: B_USER, header }, ports)).resolves.toEqual({
        id: GLOBEX.id,
        path: GLOBEX.path,
      });
    }
    // tenant A's path as a claim is hidden too, so the caller still lands in its own grant
    await expect(resolveRequestScope({ actor: B_USER, claim: ACME.path }, ports)).resolves.toEqual({
      id: GLOBEX.id,
      path: GLOBEX.path,
    });
    // a verified scope outside every grant is hidden by row security, so the caller lands in its own grant
    await expect(resolveRequestScope({ actor: CLAIM_OUTSIDE_GRANTS }, ports)).resolves.toEqual({
      id: GLOBEX.id,
      path: GLOBEX.path,
    });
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

  it("runs the chain as it is without a database", async () => {
    const memory = new MemoryScopeTreeDriver().seed([ROOT, ACME, GLOBEX]);
    const plain = new ChainScopeResolverDriver(memory, granted, buildConfig(ScopeConfig));
    await expect(
      resolveRequestScope({ actor: B_USER }, { resolver: plain, granted }),
    ).resolves.toEqual({ id: GLOBEX.id, path: GLOBEX.path });
    expect(sessions.opened).toEqual([]);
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
