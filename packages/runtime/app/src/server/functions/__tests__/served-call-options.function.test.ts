/**
 * Stackra file contract:
 * Purpose: unit tests of `servedCallOptions`, the scope step of every generated endpoint: a bearer whose token names a
 *          scope acts there; a bearer with no scope claim acts in the one scope its principal holds grants in; a
 *          principal with several grants acts where its `X-Scope-Path` names, only inside a grant; a forged scope (a
 *          header outside every grant, tenant B naming tenant A) never widens the call, and an unresolved one is the
 *          `scope_unresolved` refusal (403), never a call with no scope. The chain runs in a session over the caller's
 *          grants when the service has a database. An anonymous visitor, an API key and a service without the chain
 *          keep their options as they were.
 * Boundary: test only; the chain is the real `ChainScopeResolverDriver` of @stackra/scope over its memory tree, the
 *           grants a stand-in, the database a stand-in that records each session, and the container a map of the
 *           bindings each case needs. The memory tree has no row security, so it holds no root node (no caller here is
 *           granted one); row security itself is tested by `resolveRequestScope`'s own tests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0098;
 *                     security-tenancy-isolation-test (tenant B never reaches tenant A); STA-3274.
 */
import { CallOriginKind } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import type { Container } from "@stackra/container";
import { ActorKind, Enum, Realm } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { ErrorKind, isRefusal } from "@stackra/errors";
import {
  ChainScopeResolverDriver,
  MemoryScopeTreeDriver,
  ScopeConfig,
  ScopeUnresolvedError,
} from "@stackra/scope";
import { GrantedScopes, ScopeResolver } from "@stackra/scope/contracts";
import type { ScopeEntry } from "@stackra/scope/contracts";
import { describe, expect, it } from "@stackra/testing";

import { servedCallOptions } from "#server/functions/served-call-options.function";
import type { KeyCallOptions } from "#server/types/key-call-options.type";

/** The root's path: not in this tree, as row security hides it from every caller not granted it. */
const ROOT_PATH = "platform";
const ACME: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wa",
  path: "platform.acme",
  level: "product",
  name: "Acme",
};
const GLOBEX: ScopeEntry = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wb",
  path: "platform.globex",
  level: "product",
  name: "Globex",
};

/** A tenant user of `id`, claiming `scopeId` when its token named one (as `actorOf` maps it). */
const user = (id: string, scopeId?: ScopeRef["id"]): Actor => ({
  kind: ActorKind.User,
  id: `usr_01j9z3k4m5n6p7q8r9s0t1v2w${id}`,
  realm: Realm.Staff,
  ...(scopeId === undefined ? {} : { scopeId }),
});

const A_USER = user("1", ACME.id);
const B_USER = user("2", GLOBEX.id);
const ONE_GRANT = user("3");
const TWO_GRANTS = user("4");

/** Each caller's grants: A's and B's users in their own tenant, one user in A, one in both. */
class GrantsByUserDriver extends Driver(GrantedScopes) {
  async of(actor: Actor): Promise<readonly ScopeRef[]> {
    if (actor.id === A_USER.id || actor.id === ONE_GRANT.id) return [ACME];
    if (actor.id === B_USER.id) return [GLOBEX];
    return actor.id === TWO_GRANTS.id ? [ACME, GLOBEX] : [];
  }
}

/** A database that records the paths each scope session grants and runs the work inside it. */
class RecordingDatabase extends Database {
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
function containerOf(bindings: ReadonlyMap<unknown, object>): Pick<Container, "get" | "has"> {
  return {
    has: (token: unknown) => bindings.has(token),
    get: (token: unknown) => {
      const bound = bindings.get(token);
      if (bound === undefined) throw new Error("this case binds no such token");
      return bound;
    },
  } as Pick<Container, "get" | "has">;
}

/** A service container with the chain, the grants and, unless left out, a recording database. */
function serviceContainer(database: RecordingDatabase | undefined = new RecordingDatabase()) {
  const tree = new MemoryScopeTreeDriver().seed([ACME, GLOBEX]);
  const granted = new GrantsByUserDriver();
  const chain = new ChainScopeResolverDriver(tree, granted, buildConfig(ScopeConfig));
  const bindings = new Map<unknown, object>([
    [ScopeResolver, chain],
    [GrantedScopes, granted],
  ]);
  if (database !== undefined) bindings.set(Database, database);
  return containerOf(bindings);
}

/** A served request, with an `X-Scope-Path` header when `header` is given. */
const requestWith = (header?: string): Request =>
  new Request("http://encore/app/notes", {
    method: "POST",
    headers: header === undefined ? {} : { "X-Scope-Path": header },
  });

/** The `scope` the call options carry for `actor`'s request. */
async function scopeOf(actor: Actor, header?: string): Promise<ScopeRef | undefined> {
  return (await servedCallOptions(serviceContainer(), actor, requestWith(header), undefined))
    ?.scope;
}

describe(servedCallOptions, () => {
  it("gives a bearer with a scope claim the scope its token names", async () => {
    await expect(scopeOf(A_USER)).resolves.toEqual({ id: ACME.id, path: ACME.path });
  });

  it("gives a bearer with no scope claim the one scope its principal holds grants in", async () => {
    await expect(scopeOf(ONE_GRANT)).resolves.toEqual({ id: ACME.id, path: ACME.path });
  });

  it("takes a principal's explicit scope choice among several grants, checked against them", async () => {
    await expect(scopeOf(TWO_GRANTS, GLOBEX.path)).resolves.toEqual({
      id: GLOBEX.id,
      path: GLOBEX.path,
    });
    await expect(scopeOf(TWO_GRANTS, ACME.path)).resolves.toEqual({
      id: ACME.id,
      path: ACME.path,
    });
  });

  it("refuses a forged scope with scope_unresolved, a 403 that names itself", async () => {
    for (const header of [undefined, ROOT_PATH, "platform.initech"]) {
      const refused = await scopeOf(TWO_GRANTS, header).catch((error: unknown) => error);
      expect(isRefusal(refused, ScopeUnresolvedError)).toBe(true);
      if (!isRefusal(refused, ScopeUnresolvedError)) continue;
      expect(Enum.meta(ErrorKind, refused.kind).httpStatus).toBe(403);
      expect(refused.toEnvelope()).toMatchObject({
        code: "scope_unresolved",
        category: "forbidden",
      });
    }
  });

  it("never lets tenant B's user reach tenant A, whatever header it sends", async () => {
    for (const header of [ACME.path, `${ACME.path}.riyadh`, ROOT_PATH])
      await expect(scopeOf(B_USER, header)).resolves.toEqual({
        id: GLOBEX.id,
        path: GLOBEX.path,
      });
  });

  it("resolves inside one session over exactly the caller's grants", async () => {
    const database = new RecordingDatabase();
    await servedCallOptions(
      serviceContainer(database),
      TWO_GRANTS,
      requestWith(GLOBEX.path),
      undefined,
    );
    expect(database.sessions).toEqual([[ACME.path, GLOBEX.path]]);
  });

  it("resolves without a session when the service has no database", async () => {
    const options = await servedCallOptions(
      serviceContainer(undefined),
      A_USER,
      requestWith(),
      undefined,
    );
    expect(options).toEqual({ scope: { id: ACME.id, path: ACME.path } });
  });

  it("leaves an anonymous visitor's call and an API key's options as they were", async () => {
    const container = serviceContainer();
    const visitor: Actor = { kind: ActorKind.Anonymous, id: "anon_01j9z3k4m5n6p7q8r9s0t1v2w1" };
    await expect(
      servedCallOptions(container, visitor, requestWith(ACME.path), undefined),
    ).resolves.toBeUndefined();
    const key: KeyCallOptions = {
      credential: {
        kind: "api_key",
        id: "key_01j9z3k4m5n6p7q8r9s0t1v2w1",
        scopes: [],
        publishable: false,
      },
      origin: { kind: CallOriginKind.ApiKey, id: "key_01j9z3k4m5n6p7q8r9s0t1v2w1" },
      sandbox: false,
    };
    const client: Actor = { kind: ActorKind.ApiClient, id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w9" };
    await expect(servedCallOptions(container, client, requestWith(), key)).resolves.toBe(key);
  });

  it("leaves the options as they were in a service that binds no resolver chain", async () => {
    await expect(
      servedCallOptions(containerOf(new Map()), A_USER, requestWith(GLOBEX.path), undefined),
    ).resolves.toBeUndefined();
  });
});
