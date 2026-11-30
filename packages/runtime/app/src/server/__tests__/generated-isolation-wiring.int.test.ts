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
 *          outside any call's isolation sees no row and may write none.
 * Boundary: integration tier (`.int`): needs Docker for `usePostgres`. The fixture service is written under
 *           `.cache/generated-isolation-wiring/` (gitignored) as a workspace of its own, whose `node_modules` holds this
 *           package and its dependencies, and gen writes its `.stackra/` there. The compiled migrations run as the
 *           container's superuser; the app connects as `stackra_app`, a login role without `BYPASSRLS`, as a deployed
 *           service does. The scope tree and the principals' policy snapshots are seeded rows, the authentication is
 *           the verified actor the adapter would pass, with the call's scope set to the node the caller's token names
 *           (the adapter does not pass one yet, STA-2958): this test is about what runs after it. The container's
 *           `Database` is the database the boot connected (STA-2868).
 * Runtime: node (vitest)
 * Governing contract: ADR 0495 (call isolation); ADR 0263 (gen writes the wiring); ADR 0182 (integration tier);
 *                     ADR 0239 (decision 1); ADR 0022; STA-2807; STA-2810; STA-2868; STA-2956.
 */
import { mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { ActionPipeline } from "@stackra/actions";
import { AccessControl, CallIsolation, UnitOfWork } from "@stackra/actions/contracts";
import type { AnyClass, ModuleClass, Wiring } from "@stackra/container";
import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor, PublicId, ScopeRef } from "@stackra/contracts";
import { usePostgres } from "@stackra/database/testing";
import { generate } from "@stackra/gen/node";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { ISOLATED_NOTES_SERVICE } from "#server/__tests__/fixtures/isolated-notes-service.fixture";
import { createApp } from "#server/functions/create-app.function";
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

const ACME_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2a2" as PublicId<"usr">;
const GLOBEX_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2b2" as PublicId<"usr">;
const PLATFORM_USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2r2" as PublicId<"usr">;

/** A verified user, as `CallAuthenticator` answers one. */
const user = (id: PublicId<"usr">, home?: ScopeRef): Actor => ({
  kind: ActorKind.User,
  id,
  realm: Realm.Customer,
  ...(home === undefined ? {} : { scopeId: home.id as PublicId }),
});

/** Writes the fixture workspace: its pnpm workspace, root runway, node_modules and the service's sources. */
function writeWorkspace(): void {
  rmSync(WORKSPACE, { recursive: true, force: true });
  const files: Record<string, string> = {
    "pnpm-workspace.yaml": "packages:\n  - services/*\n",
    // The root runway's Encore app id, which gen writes into the service's encore.app.
    "runway.yaml": "providers:\n  encore:\n    app: fixture-notes\n",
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
    ] as const)
      await em.execute(
        'insert into "scope"."scope_nodes" (id, level, scope_path, name) values (?, ?, ?::ltree, ?)',
        [node.id, level, node.path, name],
      );
    // raw-sql: each principal's policy snapshot, as IAM's event writes it: the note role at their own node
    const roles = { note_writer: ["notes.note.create", "notes.note.read"] };
    for (const [principal, partition, scope] of [
      [ACME_USER, ACME.id, ACME],
      [GLOBEX_USER, GLOBEX.id, GLOBEX],
      [PLATFORM_USER, "-", ROOT],
    ] as const)
      await em.execute(
        'insert into "iam"."policy_snapshots" (tenant_id, principal, version, snapshot) values (?, ?, 1, ?::jsonb)',
        [
          partition,
          principal,
          JSON.stringify({
            version: 1,
            grants: [{ role: "note_writer", scope }],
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
   * `scope` is the node the caller's token names (its `scopePath` claim), which the adapter does not pass
   * yet (STA-2958).
   */
  const call = (type: AnyClass, input: unknown, actor: Actor, scope: ScopeRef): Promise<unknown> =>
    app.handlers.run((container) =>
      new ActionPipeline(container).execute(type as never, input as never, { actor, scope }),
    );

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
