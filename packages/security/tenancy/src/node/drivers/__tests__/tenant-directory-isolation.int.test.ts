/**
 * Stackra file contract:
 * Purpose: the isolation test of the tenant directory (ADR 0538 decision 2), on real Postgres as the service role,
 *          which has no `BYPASSRLS`, over a real scope tree (a `platform` root and one `app` product node) with the
 *          row security `scope.scope_nodes` has: an operator granted at the root creates tenants (each with its scope
 *          node under `app`) and lists every one; a tenant's own scope session sees only its own row; a session with
 *          no granted path sees no row (fail-closed); a tenant session cannot create a tenant under a node it cannot
 *          see, nor write a row with a path outside its grant; the operations tenant is seen by the operator and not
 *          by another tenant; with two nodes that take tenants and no parent named, create is refused.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so every session starts with `set local role` to the role of
 *           `tenantIsolationOptions()`. The scope node table is a fixture that applies the scope package's generated
 *           policy (`rowLevelSecurity("scope_path", { match: "ancestor" })`), because that migration is found by its
 *           path and not exported. The tree's root and product node are arranged as the container's user.
 * Runtime: node (vitest)
 * Governing contract: ADR 0538 (decision 2); ADR 0327 (decisions 3 and 9); ADR 0182 (integration tier); ADR 0022;
 *                     ADR 0269; skill `security-tenancy-isolation-test`.
 */
import { buildConfig } from "@stackra/config";
import type { PublicId, ScopeRef } from "@stackra/contracts";
import {
  type Blueprint,
  compileMigration,
  Extension,
  Migration,
  registerModelPartners,
  type SchemaBuilder,
} from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { isRefusal, NotFoundError } from "@stackra/errors";
import { ScopeConfig } from "@stackra/scope";
import { SCOPE_ENTITIES, ScopeNode, ScopeNodeService } from "@stackra/scope/node";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { TENANT_SCOPE_LEVEL } from "#core/constants/tenant-scope-level.constant";
import { CreateTenantsMigration } from "#node/database/migrations/0003-create-tenants.migration";
import { PostgresTenantDirectoryDriver } from "#node/drivers/postgres-tenant-directory.driver";
import { TENANCY_ENTITIES } from "#node/entities.gen";
import { Tenant } from "#node/models/tenant.model";
import { TenantRegistryService } from "#node/services/tenant-registry.service";
import { tenantIsolationOptions } from "#testing/functions/tenant-isolation-options.function";

/** The scope tree's table, with the generated policy of the scope package's own migration. */
class CreateScopeNodesMigration extends Migration {
  up(schema: SchemaBuilder): void {
    schema.createExtension(Extension.Ltree);
    schema.create("scope_nodes", (t: Blueprint) => {
      t.hasPublicId("scp");
      t.timestamps();
      t.string("level", 63).notNull().comment("The key of the level the node sits at.");
      t.scopePath().notNull().comment("The node's materialised path, root first.");
      t.string("name", 200).notNull().comment("The node's display name.");
      t.rowLevelSecurity("scope_path", { setting: "app.scope_paths", match: "ancestor" });
    });
  }
}

registerModelPartners([
  [ScopeNodeService, ScopeNode],
  [TenantRegistryService, Tenant],
]);

const postgres = usePostgres({
  entities: [...TENANCY_ENTITIES, ...SCOPE_ENTITIES],
  migrations: [
    compileMigration(CreateScopeNodesMigration, { schema: "scope", createsSchema: true }),
    compileMigration(CreateTenantsMigration, { schema: "tenancy", createsSchema: true }),
  ],
});

/** The role the service connects as: no superuser, no `BYPASSRLS`, not the tables' owner. */
const { role: ROLE } = tenantIsolationOptions();

const ROOT: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2r0", path: "platform" };
const APP: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2p0", path: "platform.app" };

/** The deployment's levels: the defaults with the tenant level added, as a deployment's `ScopeConfig` does. */
const scope = buildConfig(ScopeConfig, {
  values: { levels: [...buildConfig(ScopeConfig).levels, TENANT_SCOPE_LEVEL] },
});

beforeAll(async () => {
  const em = postgres.database.em();
  await em.execute(
    `do $$ begin if not exists (select 1 from pg_roles where rolname = '${ROLE}') then create role "${ROLE}" nologin nobypassrls; end if; end $$`,
  );
  for (const schema of ["scope", "tenancy"]) {
    await em.execute(`grant usage on schema "${schema}" to "${ROLE}"`);
    await em.execute(
      `grant select, insert, update, delete on all tables in schema "${schema}" to "${ROLE}"`,
    );
  }
  for (const [node, level] of [
    [ROOT, "platform"],
    [APP, "product"],
  ] as const)
    await em.execute(
      'insert into "scope"."scope_nodes" (id, level, scope_path, name, created_at, updated_at) values (?, ?, ?, ?, now(), now())',
      [node.id, level, node.path, level],
    );
});

/** Runs `work` in a scope session granted `granted`, as the service role. */
const grantedAt = <T>(granted: ScopeRef, work: () => Promise<T>): Promise<T> =>
  postgres.database.withScope(granted, async () => {
    await postgres.database.em().execute(`set local role "${ROLE}"`);
    return work();
  });

/** Runs `sql` as the service role in a transaction with no granted path. */
const ungranted = (sql: string): Promise<unknown> =>
  postgres.database.transaction(async () => {
    const em = postgres.database.em();
    await em.execute(`set local role "${ROLE}"`);
    return em.execute(sql);
  });

/** The directory over the real tables. */
const directory = () =>
  new PostgresTenantDirectoryDriver(new TenantRegistryService(new ScopeNodeService(scope), scope));

/** The scope reference of tenant `id`, read as the container's user. */
async function scopeOf(id: PublicId<"scp">): Promise<ScopeRef> {
  const [row] = (await postgres.database
    .em()
    .execute('select scope_path from "scope"."scope_nodes" where id = ?', [id])) as {
    scope_path: string;
  }[];
  return { id, path: String(row?.scope_path) };
}

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("tenant directory isolation on Postgres", { timeout: 60_000 }, () => {
  it("lets an operator granted at the root create tenants under the product node and list them all", async () => {
    const acme = await grantedAt(ROOT, () => directory().create({ name: "Acme" }, "ada"));
    const globex = await grantedAt(ROOT, () => directory().create({ name: "Globex" }, "ada"));
    expect((await scopeOf(acme.id)).path).toMatch(/^platform\.app\.acme_[0-9a-z]{6}$/);
    const listed = await grantedAt(ROOT, () => directory().list("ada"));
    expect(listed.map((tenant) => tenant.id)).toEqual(expect.arrayContaining([acme.id, globex.id]));
  });

  it("shows a tenant's own session only its own row", async () => {
    const acme = await grantedAt(ROOT, () => directory().create({ name: "Acme Two" }, "ada"));
    await grantedAt(ROOT, () => directory().create({ name: "Globex Two" }, "ada"));
    const seen = await grantedAt(await scopeOf(acme.id), () => directory().list("acme"));
    expect(seen.map((tenant) => tenant.id)).toEqual([acme.id]);
  });

  it("returns no row to a session with no granted path", async () => {
    await grantedAt(ROOT, () => directory().create({ name: "Initech" }, "ada"));
    expect(await ungranted('select count(*)::int as n from "tenancy"."tenants"')).toEqual([
      { n: 0 },
    ]);
  });

  it("keeps a tenant session from creating a tenant under a node it cannot see", async () => {
    const acme = await grantedAt(ROOT, () => directory().create({ name: "Acme Three" }, "ada"));
    const refused = await refusalOf(
      grantedAt(await scopeOf(acme.id), () =>
        directory().create({ name: "Sneaky", parent: APP }, "acme"),
      ),
    );
    expect(isRefusal(refused, NotFoundError)).toBe(true);
  });

  it("refuses a row whose path lies outside the session's grant, by the policy", async () => {
    const acme = await grantedAt(ROOT, () => directory().create({ name: "Acme Four" }, "ada"));
    await expect(
      grantedAt(await scopeOf(acme.id), () =>
        postgres.database
          .em()
          .execute(
            'insert into "tenancy"."tenants" (id, scope_id, scope_path, name, is_operations, created_by, created_at, updated_at) values (?, ?, ?, ?, false, ?, now(), now())',
            [
              "tnt_01j9z3k4m5n6p7q8r9s0t1v2x9",
              "scp_01j9z3k4m5n6p7q8r9s0t1v2x9",
              "platform.app.other",
              "Other",
              "acme",
            ],
          ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("shows the operations tenant to the operator and not to another tenant", async () => {
    const ops = await grantedAt(ROOT, () => directory().create({ name: "Operations" }, "ada"));
    const other = await grantedAt(ROOT, () => directory().create({ name: "Other" }, "ada"));
    await grantedAt(ROOT, () => directory().markOperations(ops.id));
    expect(await grantedAt(ROOT, () => directory().operationsTenant())).toBe(ops.id);
    expect(await grantedAt(await scopeOf(other.id), () => directory().operationsTenant())).toBe(
      undefined,
    );
  });

  it("refuses a create with no parent when the session sees two nodes that take tenants", async () => {
    await postgres.database
      .em()
      .execute(
        'insert into "scope"."scope_nodes" (id, level, scope_path, name, created_at, updated_at) values (?, ?, ?, ?, now(), now())',
        ["scp_01j9z3k4m5n6p7q8r9s0t1v2p9", "product", "platform.second", "second"],
      );
    await expect(
      grantedAt(ROOT, () => directory().create({ name: "Ambiguous" }, "ada")),
    ).rejects.toThrow(/needs a parent/);
    const named = await grantedAt(ROOT, () =>
      directory().create({ name: "Named", parent: APP }, "ada"),
    );
    expect((await scopeOf(named.id)).path.startsWith("platform.app.")).toBe(true);
  });
});
