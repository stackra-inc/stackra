/**
 * Stackra file contract:
 * Purpose: the isolation test of the placement store (ADR 0541 decisions 2 and 6, second slice), on real Postgres as
 *          the service role, which has no `BYPASSRLS`, over a real scope tree (a `platform` root, an `app` product node
 *          and two tenant nodes under it) with the row security `scope.scope_nodes` has: an operator granted at the
 *          root places tenants and reads every placement; a tenant's own scope session reads its own placement and
 *          never the other tenant's; a session with no granted path reads no row and the driver answers `undefined`
 *          (which the region guard refuses); a tenant session cannot place another tenant nor write a row with a path
 *          outside its grant; a tenant is placed once (its region is fixed) and only its cell moves; only a tenant
 *          node is placed.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so every session starts with `set local role` to the role of
 *           `tenantIsolationOptions()`. The scope node table is a fixture that applies the scope package's generated
 *           policy (`rowLevelSecurity("scope_path", { match: "ancestor" })`), because that migration is found by its
 *           path and not exported. The tree is arranged as the container's user.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decisions 2 and 6, second slice); ADR 0353 (decisions 1 and 2); ADR 0327 (decisions
 *                     3 and 9); ADR 0182 (integration tier); ADR 0022; ADR 0269; skill
 *                     `security-tenancy-isolation-test`.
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
import { CreatePlacedTenantsMigration } from "#node/database/migrations/0008-create-placed-tenants.migration";
import { PostgresTenantPlacementDriver } from "#node/drivers/postgres-tenant-placement.driver";
import { TENANCY_ENTITIES } from "#node/entities.gen";
import { PlacedTenant } from "#node/models/placed-tenant.model";
import { PlacedTenantService } from "#node/services/placed-tenant.service";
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
  [PlacedTenantService, PlacedTenant],
]);

const postgres = usePostgres({
  entities: [...TENANCY_ENTITIES, ...SCOPE_ENTITIES],
  migrations: [
    compileMigration(CreateScopeNodesMigration, { schema: "scope", createsSchema: true }),
    compileMigration(CreatePlacedTenantsMigration, { schema: "tenancy", createsSchema: true }),
  ],
});

/** The role the service connects as: no superuser, no `BYPASSRLS`, not the tables' owner. */
const { role: ROLE } = tenantIsolationOptions();

const ROOT: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2r0", path: "platform" };
const APP: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2p0", path: "platform.app" };

/** A tenant node under `APP`, numbered `n` (1 to 9). */
const tenantNode = (n: number): ScopeRef & { readonly id: PublicId<"scp"> } => ({
  id: `scp_01j9z3k4m5n6p7q8r9s0t1v2t${n}` as PublicId<"scp">,
  path: `platform.app.tenant_${n}`,
});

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
  const nodes: [ScopeRef, string][] = [
    [ROOT, "platform"],
    [APP, "product"],
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n): [ScopeRef, string] => [tenantNode(n), "tenant"]),
  ];
  for (const [node, level] of nodes)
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

/** Runs `work` as the service role in a transaction with no granted path. */
const ungranted = <T>(work: () => Promise<T>): Promise<T> =>
  postgres.database.transaction(async () => {
    await postgres.database.em().execute(`set local role "${ROLE}"`);
    return work();
  });

/** The placement service over the real tables. */
const service = () => new PlacedTenantService(new ScopeNodeService(scope));

/** The driver over the real tables. */
const placements = () => new PostgresTenantPlacementDriver(service());

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("tenant placement isolation on Postgres", { timeout: 60_000 }, () => {
  it("lets an operator granted at the root place tenants and read every placement", async () => {
    const [one, two] = [tenantNode(1), tenantNode(2)];
    await grantedAt(ROOT, () => service().place(one.id, "me"));
    await grantedAt(ROOT, () => service().place(two.id, "eu", "cell_b"));
    expect(await grantedAt(ROOT, () => placements().of(one.id))).toEqual({
      region: "me",
      cell: "primary",
    });
    expect(await grantedAt(ROOT, () => placements().of(two.id))).toEqual({
      region: "eu",
      cell: "cell_b",
    });
  });

  it("shows a tenant's own session its own placement and never the other's", async () => {
    const [three, four] = [tenantNode(3), tenantNode(4)];
    await grantedAt(ROOT, () => service().place(three.id, "me"));
    await grantedAt(ROOT, () => service().place(four.id, "me"));
    expect(await grantedAt(three, () => placements().of(three.id))).toEqual({
      region: "me",
      cell: "primary",
    });
    expect(await grantedAt(three, () => placements().of(four.id))).toBeUndefined();
  });

  it("reads no row and answers undefined in a session with no granted path", async () => {
    const five = tenantNode(5);
    await grantedAt(ROOT, () => service().place(five.id, "me"));
    expect(
      await ungranted(() =>
        postgres.database.em().execute('select count(*)::int as n from "tenancy"."placed_tenants"'),
      ),
    ).toEqual([{ n: 0 }]);
    expect(await ungranted(() => placements().of(five.id))).toBeUndefined();
  });

  it("keeps a tenant session from placing another tenant or writing outside its grant", async () => {
    const [six, seven] = [tenantNode(6), tenantNode(7)];
    const refused = await refusalOf(grantedAt(six, () => service().place(seven.id, "me")));
    expect(isRefusal(refused, NotFoundError)).toBe(true);
    await expect(
      grantedAt(six, () =>
        postgres.database
          .em()
          .execute(
            'insert into "tenancy"."placed_tenants" (id, scope_id, scope_path, region, cell, created_at, updated_at) values (?, ?, ?, ?, ?, now(), now())',
            ["tpm_01j9z3k4m5n6p7q8r9s0t1v2x9", seven.id, seven.path, "me", "primary"],
          ),
      ),
    ).rejects.toThrow(/row-level security/i);
    expect(await grantedAt(ROOT, () => placements().of(seven.id))).toBeUndefined();
  });

  it("places a tenant once and moves only its cell", async () => {
    const eight = tenantNode(8);
    await grantedAt(ROOT, () => service().place(eight.id, "me"));
    await expect(grantedAt(ROOT, () => service().place(eight.id, "eu"))).rejects.toThrow(
      /region is fixed/,
    );
    await grantedAt(ROOT, () => service().moveCell(eight.id, "cell_c"));
    expect(await grantedAt(ROOT, () => placements().of(eight.id))).toEqual({
      region: "me",
      cell: "cell_c",
    });
    const nine = tenantNode(9);
    const missing = await refusalOf(grantedAt(ROOT, () => service().moveCell(nine.id, "cell_c")));
    expect(isRefusal(missing, NotFoundError)).toBe(true);
  });

  it("places only a tenant node, with a well-formed region and cell", async () => {
    await expect(
      grantedAt(ROOT, () => service().place(APP.id as PublicId<"scp">, "me")),
    ).rejects.toThrow(/not a tenant/);
    await expect(grantedAt(ROOT, () => service().place(tenantNode(9).id, "ME"))).rejects.toThrow(
      /region key/,
    );
    await expect(
      grantedAt(ROOT, () => service().place(tenantNode(9).id, "me", "Bad Cell")),
    ).rejects.toThrow(/connection-set name/);
  });
});
