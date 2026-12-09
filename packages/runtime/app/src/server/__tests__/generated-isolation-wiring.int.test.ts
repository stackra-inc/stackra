/**
 * Stackra file contract:
 * Purpose: the end-to-end proof, on real Postgres, that gen's wiring alone makes a tenant-owned create persist and
 *          stay inside its tenant (STA-2956, proving STA-2807 and STA-2810): gen runs on a service whose `Note`
 *          belongs to a tenant, the service boots through `createApp` from what gen wrote (`#stackra/registrations`,
 *          the root module, `#stackra/wiring`, `#stackra/boot`) with nothing bound by hand, and calls run as the
 *          generated Encore adapter runs them (`ActionPipeline.execute` inside `handlers.run`). The wiring binds
 *          tenancy's `CallIsolationDriver`, the database's `DatabaseUnitOfWorkDriver` and IAM's
 *          `IamAccessControlDriver`; a create by an Acme user persists one row owned by Acme, Acme's list shows it,
 *          Globex's list does not, a user with no tenant is refused and nothing is written, and the service role
 *          outside any call's isolation sees no row and may write none. The served path (STA-3274, review L3), through
 *          `serveGuardedCall` wired as the generated `answerCall` wires it, with real signed tokens: gen's wiring binds
 *          the scope chain and IAM's granted scopes; a tenant user's create and list run in the scope its token names;
 *          tenant B's caller naming tenant A (or a branch of it, or the root) in `X-Scope-Path` runs in tenant B and
 *          lists exactly its own note; a tenant member whose platform-level grant covers another tenant is refused
 *          403 `scope_unresolved` there; a forged claim, a forged signature and a token for another audience are 401;
 *          an operator granted at the root among several grants resolves the root; a child header is accepted and a
 *          sibling branch's dropped; a caller with no grant and a tenant user whose token names no tenant are 403; a
 *          database that is down throws for the 500 answer.
 * Boundary: integration tier (`.int`): needs Docker for `usePostgres`. The fixture service is written under
 *           `.cache/generated-isolation-wiring/` (gitignored) as a workspace of its own, whose `node_modules` holds this
 *           package and its dependencies, and gen writes its `.stackra/` there. The compiled migrations run as the
 *           container's superuser; the app connects as `stackra_app`, a login role without `BYPASSRLS`, as a deployed
 *           service does. The scope tree and the principals' policy snapshots are seeded rows. The first cases pass the
 *           verified actor and set the call's scope by hand, to test what runs after it; the served cases send signed
 *           tokens through the endpoint and resolve the scope as the adapter does (STA-2958, STA-3274), with only the
 *           Encore request adaptation left out and the test issuer's key and audience in place of the service's. The container's `Database` is the database the boot connected (STA-2868).
 * Runtime: node (vitest)
 * Governing contract: ADR 0495 (call isolation); ADR 0263 (gen writes the wiring); ADR 0182 (integration tier);
 *                     ADR 0239 (decision 1); ADR 0022; ADR 0327 (amendment of 2026-12-05); STA-2807; STA-2810;
 *                     STA-2868; STA-2956; STA-3274.
 */
import { mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { ActionPipeline, requestCallOptions } from "@stackra/actions";
import { AccessControl, CallIsolation, UnitOfWork } from "@stackra/actions/contracts";
import type { AnyClass, Container, ModuleClass, Wiring } from "@stackra/container";
import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor, PublicId, ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import type { ProblemDetails } from "@stackra/errors";
import { generate } from "@stackra/gen/node";
import { GrantedScopes, ScopeResolver } from "@stackra/scope/contracts";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { BearerConfig } from "#config/bearer.config";
import { JsonWebKeys } from "#contracts/ports/json-web-keys.port";
import { ISOLATED_NOTES_SERVICE } from "#server/__tests__/fixtures/isolated-notes-service.fixture";
import {
  ISSUER_CONFIG,
  IssuerKeys,
  userToken,
} from "#server/__tests__/fixtures/signed-tokens.fixture";
import { createApp } from "#server/functions/create-app.function";
import { SCOPE_RESPONSE_HEADER } from "#server/constants/scope-response-header.constant";
import { serveGuardedCall } from "#server/functions/serve-guarded-call.function";
import { serveTypedCall } from "#server/functions/serve-typed-call.function";
import { CallAuthenticator } from "#server/services/call-authenticator.service";
import type { ServedCallOptions } from "#server/types/served-call-options.type";
import type { ServerApp } from "#server/types/server-app.type";

/** This package's root, its node_modules and the fixture workspace. */
const PACKAGE = fileURLToPath(new URL("../../../", import.meta.url));
const WORKSPACE = join(PACKAGE, ".cache", "generated-isolation-wiring");
const MEMBER = join(WORKSPACE, "services", "notes");

/** The login role the app connects as: neither a superuser nor `BYPASSRLS`. */
const APP_ROLE = "stackra_app";
const APP_PASSWORD = "stackra-app-int-test";

const ROOT: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2r1", path: "platform" };
const ACME: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2a1", path: "platform.acme" };
const GLOBEX: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2b1", path: "platform.globex" };
/** Two branches of Acme: a child scope and its sibling. */
const ACME_RIYADH: ScopeRef = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2a3",
  path: "platform.acme.riyadh",
};
const ACME_JEDDAH: ScopeRef = {
  id: "scp_01j9z3k4m5n6p7q8r9s0t1v2a4",
  path: "platform.acme.jeddah",
};

const ACME_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2a2" as PublicId<"usr">;
const GLOBEX_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2b2" as PublicId<"usr">;
const PLATFORM_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2r2" as PublicId<"usr">;
/** A signed-in user with no policy snapshot, so no grant anywhere. */
const UNGRANTED_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2z2" as PublicId<"usr">;
/** A platform operator granted at the root and in Acme, whose token names no scope. */
const OPERATOR_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2r3" as PublicId<"usr">;
/** Acme's member granted only at the Riyadh branch, whose token names Acme. */
const BRANCH_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2a5" as PublicId<"usr">;
/** Globex's member whose snapshot holds a platform-level grant (support staff who is also a member). */
const SUPPORT_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2b5" as PublicId<"usr">;

/** A verified user, as `CallAuthenticator` answers one. */
const user = (id: PublicId<"usr">, home?: ScopeRef): Actor => ({
  kind: ActorKind.User,
  id,
  realm: Realm.Customer,
  ...(home === undefined ? {} : { scopeId: home.id as PublicId }),
});

/** A signed token of a user granted note rights, naming `scope` when given. */
const tokenOf = (userId: PublicId<"usr">, scope?: ScopeRef, realm: Realm = Realm.Customer) =>
  userToken({ userId, realm, ...(scope === undefined ? {} : { scope }) });

/**
 * The call's container with the issuer this test signs with in place of the service's own (`BearerConfig`,
 * `JsonWebKeys`) and, when given, a replaced database; every other token is the bound container's.
 */
const issuerContainer = (
  bound: Pick<Container, "get" | "has">,
  database?: Database,
): Pick<Container, "get" | "has"> =>
  ({
    has: (key: unknown) => bound.has(key as never),
    get: (key: unknown) => {
      if (key === BearerConfig) return ISSUER_CONFIG;
      if (key === JsonWebKeys) return new IssuerKeys();
      if (key === Database && database !== undefined) return database;
      return bound.get(key as never);
    },
  }) as unknown as Pick<Container, "get" | "has">;

/**
 * Writes the fixture workspace: its pnpm workspace, node_modules and the service's sources. No root runway: since
 * 0.34.0 gen needs no engine app key, and refuses a runway that still carries the removed `providers.encore` block.
 */
function writeWorkspace(): void {
  rmSync(WORKSPACE, { recursive: true, force: true });
  const files: Record<string, string> = {
    "pnpm-workspace.yaml": "packages:\n  - services/*\n",
    ...Object.fromEntries(
      Object.entries(ISOLATED_NOTES_SERVICE).map(([path, content]) => [
        `services/notes/${path}`,
        content,
      ]),
    ),
  };
  for (const [path, content] of Object.entries(files)) {
    const target = join(WORKSPACE, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  // This package's dependencies, and this package itself, resolve from the workspace as from an installed one.
  const modules = join(WORKSPACE, "node_modules");
  const scoped = join(modules, "@stackra");
  mkdirSync(scoped, { recursive: true });
  for (const name of readdirSync(join(PACKAGE, "node_modules")).filter(
    (entry) => !entry.startsWith("."),
  ))
    if (name !== "@stackra") symlinkSync(join(PACKAGE, "node_modules", name), join(modules, name));
  for (const name of readdirSync(join(PACKAGE, "node_modules", "@stackra")))
    symlinkSync(join(PACKAGE, "node_modules", "@stackra", name), join(scoped, name));
  symlinkSync(PACKAGE, join(scoped, "app"));
}

/** What gen wrote, loaded as the generated server entry loads it. */
interface Generated {
  readonly root: ModuleClass;
  readonly wiring: Wiring;
  readonly boot: (
    container: Parameters<NonNullable<Parameters<typeof createApp>[1]["boot"]>>[0],
    options: { readonly signal: AbortSignal; readonly url?: string },
  ) => Promise<void>;
  readonly CreateNoteAction: AnyClass;
  readonly ListNotesQuery: AnyClass;
}

/** Imports a file of the fixture service by its path under the member. */
const load = <T>(path: string): Promise<T> =>
  import(/* @vite-ignore */ join(MEMBER, path)) as Promise<T>;

beforeAll(async () => {
  writeWorkspace();
  const { errors } = await generate(MEMBER);
  if (errors.length > 0)
    throw new Error(
      `gen refused the fixture service:\n${errors.map((error) => `${error.code}: ${error.message}`).join("\n")}`,
    );
}, 300_000);

const postgres = usePostgres({
  entities: [],
  migrationsDirectory: join(MEMBER, ".stackra", "migrations"),
});

/** Runs `sql` as the app's role with no tenant set, as a query outside the call's isolation would. */
const unisolated = (sql: string, params: unknown[] = []): Promise<unknown[]> =>
  postgres.database.transaction(async () => {
    const em = postgres.database.em();
    // raw-sql: the app's role, which row-level security applies to, for this transaction only
    await em.execute(`set local role ${APP_ROLE}`);
    return (await em.execute(sql, params)) as unknown[];
  });

describe("the generated isolation and access wiring on Postgres", () => {
  let app: ServerApp;
  let generated: Generated;

  beforeAll(async () => {
    const em = postgres.database.em();
    // raw-sql: the service's login role, which row-level security applies to, and its rights on every schema
    await em.execute(
      `create role ${APP_ROLE} login password '${APP_PASSWORD}' nosuperuser nobypassrls`,
    );
    const schemas = (await em.execute(
      "select nspname from pg_namespace where nspname not like 'pg\\_%' and nspname <> 'information_schema'",
    )) as { nspname: string }[];
    for (const { nspname } of schemas) {
      const schema = `"${nspname.replaceAll('"', '""')}"`;
      // raw-sql: what a deployed service's role holds: use the schema, read and write its tables
      await em.execute(`grant usage on schema ${schema} to ${APP_ROLE}`);
      await em.execute(
        `grant select, insert, update, delete on all tables in schema ${schema} to ${APP_ROLE}`,
      );
      await em.execute(`grant usage, select on all sequences in schema ${schema} to ${APP_ROLE}`);
    }
    // raw-sql: the scope tree: the platform root and two tenants
    for (const [node, level, name] of [
      [ROOT, "platform", "Platform"],
      [ACME, "tenant", "Acme"],
      [GLOBEX, "tenant", "Globex"],
      [ACME_RIYADH, "branch", "Riyadh"],
      [ACME_JEDDAH, "branch", "Jeddah"],
    ] as const)
      await em.execute(
        'insert into "scope"."scope_nodes" (id, level, scope_path, name) values (?, ?, ?::ltree, ?)',
        [node.id, level, node.path, name],
      );
    // raw-sql: each principal's policy snapshot, as IAM's event writes it: the note role at their own node
    const roles = { note_writer: ["notes.note.create", "notes.note.read"] };
    for (const [principal, partition, scopes] of [
      [ACME_USER, ACME.id, [ACME]],
      [GLOBEX_USER, GLOBEX.id, [GLOBEX]],
      [PLATFORM_USER, "-", [ROOT]],
      [OPERATOR_USER, "-", [ROOT, ACME]],
      [BRANCH_USER, ACME.id, [ACME_RIYADH]],
      [SUPPORT_USER, GLOBEX.id, [ROOT]],
    ] as const)
      await em.execute(
        'insert into "iam"."policy_snapshots" (tenant_id, principal, version, snapshot) values (?, ?, 1, ?::jsonb)',
        [
          partition,
          principal,
          JSON.stringify({
            version: 1,
            grants: scopes.map((scope) => ({ role: "note_writer", scope })),
            roles,
            denies: [],
            visibility: [],
          }),
        ],
      );

    await load("./.stackra/gen/registrations.ts");
    const [module, wiring, boot, create, list] = await Promise.all([
      load<Record<string, ModuleClass>>("./.stackra/gen/module.ts"),
      load<{ wiring: Wiring }>("./.stackra/gen/wiring.ts"),
      load<Pick<Generated, "boot">>("./.stackra/gen/boot.ts"),
      load<{ CreateNoteAction: AnyClass }>("./src/modules/notes/actions/create-note.action.ts"),
      load<{ ListNotesQuery: AnyClass }>("./src/modules/notes/queries/list-notes.query.ts"),
    ]);
    const root = module["NotesModule"];
    if (root === undefined) throw new Error("gen wrote no NotesModule");
    generated = {
      root,
      wiring: wiring.wiring,
      boot: boot.boot,
      CreateNoteAction: create.CreateNoteAction,
      ListNotesQuery: list.ListNotesQuery,
    };
    const url = new URL(postgres.url);
    url.username = APP_ROLE;
    url.password = APP_PASSWORD;
    // The generated entry, with the test database's url where Encore's would be.
    app = await createApp(generated.root, {
      wiring: generated.wiring,
      boot: (container, options) => generated.boot(container, { ...options, url: url.toString() }),
    });
  }, 300_000);

  afterAll(async () => {
    await app?.close();
  });

  /**
   * Runs `type` with `input` as `actor` in `scope`, as the generated Encore adapter does once the caller is verified;
   * `scope` is set by hand to the node the caller's token names (its `scopePath` claim), to test what runs after it.
   */
  const call = (type: AnyClass, input: unknown, actor: Actor, scope: ScopeRef): Promise<unknown> =>
    app.handlers.run((container) =>
      new ActionPipeline(container).execute(type as never, input as never, { actor, scope }),
    );

  /** What one call through the endpoint answered, and the served options the call ran with. */
  interface Served {
    readonly status: number;
    /** The `Stackra-Scope` answer header: the scope the call ran in. */
    readonly ranIn: string | null;
    readonly body: Record<string, unknown>;
    readonly options: ServedCallOptions | undefined;
  }

  /**
   * Runs one call through `serveTypedCall` as the generated `answerTyped` wires it (review R4): the host's auth
   * handler (`CallAuthenticator`, as gen's default `auth.ts` runs it) verifies `token` first and its auth data names
   * the actor, then the request guards, the scope step over the call's container and the action pipeline with
   * `{ actor, ...requestCallOptions(request), ...call }`. A token the handler refuses is Encore's 401 before the
   * endpoint runs, answered here as `{ status: 401 }`.
   */
  const typedEndpoint = (
    type: AnyClass,
    input: Record<string, unknown>,
    token: string,
    header?: string,
  ): Promise<{
    readonly status: number;
    readonly envelope?: ProblemDetails;
    readonly scope?: ScopeRef;
  }> =>
    app.handlers.run(async (bound) => {
      const container = issuerContainer(bound);
      const auth = await new CallAuthenticator(container)
        .authenticate({ authorization: `Bearer ${token}` })
        .catch(() => undefined);
      if (auth === undefined) return { status: 401 };
      let ran: ServedCallOptions | undefined;
      const request = new Request("http://encore/notes", {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          ...(header === undefined ? {} : { "x-scope-path": header }),
        },
      });
      const answer = await serveTypedCall({
        request,
        actor: auth.actor,
        authData: auth,
        anonymous: false,
        action: type,
        container,
        guard: (guarded) => app.handlers.guard(guarded, bound),
        execute: (verified, served) => {
          ran = served;
          return new ActionPipeline(container).execute(type as never, input as never, {
            actor: verified,
            ...requestCallOptions(request),
            ...served,
          });
        },
      });
      return answer.ok
        ? { status: 200, ...(ran?.scope === undefined ? {} : { scope: ran.scope }) }
        : { status: answer.status, envelope: answer.envelope };
    });

  /**
   * Sends one POST through `serveGuardedCall` exactly as the generated `answerCall` wires it (STA-3274, review L3):
   * the app's request guards, the real `CallAuthenticator` verifying `token` against the test issuer's published key,
   * the call's container (whose scope step resolves the scope inside the caller's grants through the real Postgres
   * tree and snapshots) and the action pipeline with `{ actor, ...requestCallOptions(request), ...options }`. Only the
   * Encore `IncomingMessage` to `Request` adaptation is left out. `database` replaces the bound database, to take it
   * down.
   */
  const endpoint = (
    type: AnyClass,
    input: unknown,
    token: string,
    options: { readonly header?: string; readonly database?: Database } = {},
  ): Promise<Served> =>
    app.handlers.run(async (bound) => {
      const container = issuerContainer(bound, options.database);
      let ran: ServedCallOptions | undefined;
      const response = await serveGuardedCall({
        request: new Request("http://encore/notes", {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            ...(options.header === undefined ? {} : { "x-scope-path": options.header }),
          },
          body: JSON.stringify(input),
        }),
        path: "/notes",
        maxBodyBytes: 1_048_576,
        anonymous: false,
        action: type,
        container,
        guard: (guarded) => app.handlers.guard(guarded, bound),
        authenticate: (credentials) => new CallAuthenticator(container).authenticate(credentials),
        execute: (body, actor, guarded, served) => {
          ran = served;
          return new ActionPipeline(container).execute(type as never, body as never, {
            actor,
            ...requestCallOptions(guarded),
            ...served,
          });
        },
      });
      return {
        status: response.status,
        ranIn: response.headers.get(SCOPE_RESPONSE_HEADER),
        body: (await response.json()) as Record<string, unknown>,
        options: ran,
      };
    });

  it("binds the isolation, the unit of work and the access control from gen's wiring", async () => {
    const bound = await app.handlers.run(async (container) => [
      container.get(CallIsolation).constructor.name,
      container.get(UnitOfWork).constructor.name,
      container.get(AccessControl).constructor.name,
    ]);
    expect(bound).toEqual([
      "CallIsolationDriver",
      "DatabaseUnitOfWorkDriver",
      "IamAccessControlDriver",
    ]);
  });

  it("persists a create in the caller's tenant, shows it to that tenant and hides it from another", async () => {
    const created = (await call(
      generated.CreateNoteAction,
      { text: "Acme's note" },
      user(ACME_USER, ACME),
      ACME,
    )) as {
      id: string;
      text: string;
    };
    expect(created.text).toBe("Acme's note");

    // raw-sql: as the superuser, past row-level security: the one row, owned by Acme
    const rows = (await postgres.database
      .em()
      .execute('select id, tenant_id as owner, text from "notes"."notes"')) as {
      id: string;
      owner: string;
      text: string;
    }[];
    expect(rows).toEqual([{ id: created.id, owner: ACME.id, text: "Acme's note" }]);

    const acme = (await call(
      generated.ListNotesQuery,
      { limit: 20 },
      user(ACME_USER, ACME),
      ACME,
    )) as {
      items: { id: string }[];
    };
    expect(acme.items.map((note) => note.id)).toEqual([created.id]);
    const globex = (await call(
      generated.ListNotesQuery,
      { limit: 20 },
      user(GLOBEX_USER, GLOBEX),
      GLOBEX,
    )) as {
      items: unknown[];
    };
    expect(globex.items).toEqual([]);
  });

  it("refuses a create by a user with no tenant and writes nothing", async () => {
    const before = (await postgres.database
      .em()
      .execute('select count(*)::int as count from "notes"."notes"')) as { count: number }[];
    await expect(
      call(generated.CreateNoteAction, { text: "nobody's note" }, user(PLATFORM_USER), ROOT),
    ).rejects.toThrow(/tenantId/);
    const after = (await postgres.database
      .em()
      .execute('select count(*)::int as count from "notes"."notes"')) as { count: number }[];
    expect(after).toEqual(before);
  });

  it("binds the scope chain and IAM's granted scopes from gen's wiring (STA-3274)", async () => {
    const bound = await app.handlers.run(async (container) => [
      container.get(ScopeResolver).constructor.name,
      container.get(GrantedScopes).constructor.name,
    ]);
    expect(bound).toEqual(["ChainScopeResolverDriver", "IamGrantedScopesDriver"]);
  });

  it("serves a signed tenant user's create and list in the scope its token names, through the endpoint", async () => {
    const token = await tokenOf(ACME_USER, ACME);
    const created = await endpoint(
      generated.CreateNoteAction,
      { text: "Acme's endpoint note" },
      token,
    );
    expect(created.status).toBe(200);
    expect(created.options?.scope).toEqual(ACME);
    expect(created.ranIn).toBe(ACME.path);
    const listed = await endpoint(generated.ListNotesQuery, { limit: 20 }, token);
    expect(listed.status).toBe(200);
    expect((listed.body["items"] as { id: string }[]).map((note) => note.id)).toContain(
      created.body["id"],
    );
  });

  it("refuses tenant B's caller naming tenant A with 403, and serves it its own rows at home (review R1)", async () => {
    const globex = await tokenOf(GLOBEX_USER, GLOBEX);
    const own = await endpoint(generated.CreateNoteAction, { text: "Globex's note" }, globex);
    expect(own.status).toBe(200);
    for (const header of [ACME.path, ACME_RIYADH.path, ROOT.path]) {
      // the header names no grant of the caller: refused, never dropped and served in Globex instead
      const refused = await endpoint(generated.ListNotesQuery, { limit: 20 }, globex, { header });
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({ code: "scope_unresolved", category: "forbidden" });
      expect(refused.options).toBeUndefined();
      expect(refused.ranIn).toBeNull();
    }
    const home = await endpoint(generated.ListNotesQuery, { limit: 20 }, globex);
    expect(home.status).toBe(200);
    expect(home.ranIn).toBe(GLOBEX.path);
    expect((home.body["items"] as { id: string }[]).map((note) => note.id)).toEqual([
      own.body["id"],
    ]);
  });

  it("refuses with 403 a tenant member whose platform-level grant would reach another tenant", async () => {
    const support = await tokenOf(SUPPORT_USER, GLOBEX);
    for (const header of [ACME.path, ROOT.path]) {
      const refused = await endpoint(generated.ListNotesQuery, { limit: 20 }, support, { header });
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({ code: "scope_unresolved", category: "forbidden" });
      expect(refused.options).toBeUndefined();
    }
    const home = await endpoint(generated.ListNotesQuery, { limit: 20 }, support);
    expect(home.status).toBe(200);
    expect(home.options?.scope).toEqual(GLOBEX);
  });

  it("refuses tokens that do not verify: a forged claim, a forged signature, another audience", async () => {
    const forgedClaim = await userToken({
      userId: ACME_USER,
      realm: Realm.Customer,
      scope: GLOBEX,
      memberships: [ACME],
    });
    const forgedSignature = await userToken({
      userId: ACME_USER,
      realm: Realm.Customer,
      scope: ACME,
      forged: true,
    });
    const otherAudience = await userToken({
      userId: ACME_USER,
      realm: Realm.Customer,
      scope: ACME,
      audience: "another-project",
    });
    for (const token of [forgedClaim, forgedSignature, otherAudience]) {
      const refused = await endpoint(generated.ListNotesQuery, { limit: 20 }, token);
      expect(refused.status).toBe(401);
      expect(refused.body).toMatchObject({ code: "request_refused" });
      expect(refused.options).toBeUndefined();
    }
  });

  it("resolves the root for a caller granted at the root among several grants, with no header", async () => {
    const operator = await tokenOf(OPERATOR_USER, undefined, Realm.Platform);
    const listed = await endpoint(generated.ListNotesQuery, { limit: 20 }, operator);
    expect(listed.status).toBe(200);
    expect(listed.options?.scope).toEqual(ROOT);
    // a platform principal with one grant and no header acts in that grant
    const platform = await endpoint(
      generated.ListNotesQuery,
      { limit: 20 },
      await tokenOf(PLATFORM_USER, undefined, Realm.Platform),
    );
    expect(platform.options?.scope).toEqual(ROOT);
  });

  it("accepts a child scope in X-Scope-Path and refuses a sibling branch the caller holds no grant in", async () => {
    const child = await endpoint(
      generated.ListNotesQuery,
      { limit: 20 },
      await tokenOf(ACME_USER, ACME),
      {
        header: ACME_RIYADH.path,
      },
    );
    expect(child.status).toBe(200);
    expect(child.options?.scope).toEqual(ACME_RIYADH);
    expect(child.ranIn).toBe(ACME_RIYADH.path);
    const branch = await tokenOf(BRANCH_USER, ACME);
    // a stale selection of a branch the caller lost: refused, never moved to the branch it still holds (review R1)
    const sibling = await endpoint(generated.ListNotesQuery, { limit: 20 }, branch, {
      header: ACME_JEDDAH.path,
    });
    expect(sibling.status).toBe(403);
    expect(sibling.body).toMatchObject({ code: "scope_unresolved" });
    expect(sibling.options).toBeUndefined();
    const own = await endpoint(generated.ListNotesQuery, { limit: 20 }, branch, {
      header: ACME_RIYADH.path,
    });
    expect(own.status).toBe(200);
    expect(own.ranIn).toBe(ACME_RIYADH.path);
  });

  it("refuses with 403 a caller with no grant, and a tenant user whose token names no tenant", async () => {
    for (const token of [await tokenOf(UNGRANTED_USER, ACME), await tokenOf(ACME_USER)]) {
      const refused = await endpoint(generated.ListNotesQuery, { limit: 20 }, token, {
        header: ACME.path,
      });
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({ code: "scope_unresolved" });
      expect(refused.options).toBeUndefined();
    }
  });

  it("serves a typed endpoint in the scope a signed token names, and refuses cross-tenant and ungranted calls (R4)", async () => {
    const acme = await tokenOf(ACME_USER, ACME);
    const served = await typedEndpoint(generated.ListNotesQuery, { limit: 20 }, acme);
    expect(served).toEqual({ status: 200, scope: ACME });
    const child = await typedEndpoint(
      generated.ListNotesQuery,
      { limit: 20 },
      acme,
      ACME_RIYADH.path,
    );
    expect(child).toEqual({ status: 200, scope: ACME_RIYADH });
    const globex = await tokenOf(GLOBEX_USER, GLOBEX);
    for (const [token, header] of [
      [globex, ACME.path],
      [await tokenOf(UNGRANTED_USER, ACME), undefined],
      [await tokenOf(SUPPORT_USER, GLOBEX), ACME.path],
    ] as const) {
      const refused = await typedEndpoint(generated.ListNotesQuery, { limit: 20 }, token, header);
      expect(refused.status).toBe(403);
      expect(refused.envelope).toMatchObject({ code: "scope_unresolved", category: "forbidden" });
    }
    const forged = await userToken({
      userId: ACME_USER,
      realm: Realm.Customer,
      scope: ACME,
      forged: true,
    });
    expect((await typedEndpoint(generated.ListNotesQuery, { limit: 20 }, forged)).status).toBe(401);
  });

  it("fails with an error for the 500 answer, never a scope, when the database is down", async () => {
    const down = new (class extends Database {
      em(): ReturnType<Database["em"]> {
        throw new Error("connection refused");
      }

      transaction<T>(): Promise<T> {
        return Promise.reject(new Error("connection refused"));
      }

      withScope<T>(): Promise<T> {
        return Promise.reject(new Error("connection refused"));
      }

      async close(): Promise<void> {
        await Promise.resolve();
      }
    })();
    await expect(
      endpoint(generated.ListNotesQuery, { limit: 20 }, await tokenOf(ACME_USER, ACME), {
        database: down,
      }),
    ).rejects.toThrow(/connection refused/);
  });

  it("shows the service role no row outside a call's isolation, and refuses its unisolated write", async () => {
    expect(await unisolated('select id from "notes"."notes"')).toEqual([]);
    await expect(
      unisolated('insert into "notes"."notes" (id, tenant_id, text) values (?, ?, ?)', [
        "not_01j9z3k4m5n6p7q8r9s0t1v2z9",
        ACME.id,
        "a note with no isolation",
      ]),
    ).rejects.toThrow(/row-level security/);
  });
});
