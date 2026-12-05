/**
 * Stackra file contract:
 * Purpose: the scoped service the scope-step tests share (STA-3274): two tenants' scope nodes (Acme and Globex), the
 *          callers of every case (a user whose token names Acme, one whose token names Globex, one with no claim and
 *          one grant, one with no claim and grants in both), their grants, a database stand-in that records each
 *          scope session, and a call's container that binds the real `ChainScopeResolverDriver` over them, as gen's
 *          wiring does in a service that declares `@stackra/iam` and `@stackra/scope`.
 * Boundary: test data only, read by the tests of `servedCallOptions`, `resolveCallerScope`, `serveGuardedCall` and
 *           `serveTypedCall`, so every transport's test runs against the one fixture rather than a copy. The memory
 *           tree has no row security, so it holds no root node (no caller here is granted one); row security itself
 *           is tested by `resolveRequestScope`'s own tests in @stackra/scope and by the Postgres int test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0327 (decision 7 and its amendment of 2026-12-05);
 *                     security-tenancy-isolation-test (tenant B never reaches tenant A).
 */
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import type { Container } from "@stackra/container";
import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { ChainScopeResolverDriver, MemoryScopeTreeDriver, ScopeConfig } from "@stackra/scope";
import { GrantedScopes, ScopeResolver, ScopeTree } from "@stackra/scope/contracts";
import type { ScopeEntry } from "@stackra/scope/contracts";

/** The root's path: not in this tree, as row security hides it from every caller not granted it. */
export const ROOT_PATH = "platform";

/** Tenant A's node. */
export const ACME: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wa",
  path: "platform.acme",
  level: "product",
  name: "Acme",
};

/** Tenant B's node. */
export const GLOBEX: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wb",
  path: "platform.globex",
  level: "product",
  name: "Globex",
};

/** `node` as a call carries it: its id and path only. */
export const refOf = (node: ScopeRef): ScopeRef => ({ id: node.id, path: node.path });

/** A signed-in user of `id`, claiming `scopeId` when its token named one (as identity's `actorOf` maps it). */
const user = (id: string, scopeId?: ScopeRef["id"]): Actor => ({
  kind: ActorKind.User,
  id: `usr_01j9z3k4m5n6p7q8r9s0t1v2w${id}`,
  realm: Realm.Staff,
  ...(scopeId === undefined ? {} : { scopeId }),
});

/** Tenant A's user, whose token names Acme. */
export const A_USER = user("1", ACME.id);

/** Tenant B's user, whose token names Globex. */
export const B_USER = user("2", GLOBEX.id);

/** A user whose token names no scope, granted in Acme only. */
export const ONE_GRANT = user("3");

/** A user whose token names no scope, granted in Acme and Globex. */
export const TWO_GRANTS = user("4");

/** Each caller's grants: A's and B's users in their own tenant, one user in Acme, one in both. */
class GrantsByUserDriver extends Driver(GrantedScopes) {
  async of(actor: Actor): Promise<readonly ScopeRef[]> {
    if (actor.id === A_USER.id || actor.id === ONE_GRANT.id) return [ACME];
    if (actor.id === B_USER.id) return [GLOBEX];
    return actor.id === TWO_GRANTS.id ? [ACME, GLOBEX] : [];
  }
}

/** A database that records the paths each scope session grants and runs the work inside it. */
export class RecordingDatabase extends Database {
  /** The paths of each session opened, in order. */
  readonly sessions: (readonly string[])[] = [];

  em(): ReturnType<Database["em"]> {
    throw new Error("the scope step opens sessions only");
  }

  transaction<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }

  async withScope<T>(scopes: ScopeRef | readonly ScopeRef[], work: () => Promise<T>): Promise<T> {
    this.sessions.push(("path" in scopes ? [scopes] : scopes).map((scope) => scope.path));
    return work();
  }

  async close(): Promise<void> {
    await Promise.resolve();
  }
}

/** A call's container holding `bindings` only. */
export function containerOf(
  bindings: ReadonlyMap<unknown, object>,
): Pick<Container, "get" | "has"> {
  return {
    has: (token: unknown) => bindings.has(token),
    get: (token: unknown) => {
      const bound = bindings.get(token);
      if (bound === undefined) throw new Error("this case binds no such token");
      return bound;
    },
  } as Pick<Container, "get" | "has">;
}

/** A service's call container with the chain, the grants and, unless left out, a recording database. */
export function scopedContainer(
  database: RecordingDatabase | undefined = new RecordingDatabase(),
): Pick<Container, "get" | "has"> {
  const tree = new MemoryScopeTreeDriver().seed([ACME, GLOBEX]);
  const granted = new GrantsByUserDriver();
  const bindings = new Map<unknown, object>([
    [ScopeResolver, new ChainScopeResolverDriver(tree, granted, buildConfig(ScopeConfig))],
    [GrantedScopes, granted],
    [ScopeTree, tree],
  ]);
  if (database !== undefined) bindings.set(Database, database);
  return containerOf(bindings);
}
