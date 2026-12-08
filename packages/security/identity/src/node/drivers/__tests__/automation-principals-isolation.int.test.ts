/**
 * Stackra file contract:
 * Purpose: the tenant isolation test of the automation principal store (ADR 0541 decisions 6 and 7.4), on real
 *          Postgres through `CallIsolationDriver` and as the service role, which has no `BYPASSRLS`: tenant B never
 *          lists tenant A's principals; B's revoke of A's principal changes nothing, and B's raw read, update or
 *          delete of it reaches no row; a row written for another tenant
 *          is refused by the policy; the driver refuses an input of another tenant before any read or write; a session
 *          with no tenant reads no tenant's principal; minting is idempotent per automation and tenant, also for two
 *          mints at once, the same automation id in two tenants gets two principals, and a revoke lets the next mint
 *          give a new one.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so each call starts with `set local role` to the role of
 *           `tenantIsolationOptions()`, created here with the rights an app session has.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decisions 6 and 7.4); ADR 0153 (decision 2); ADR 0239 (gap C); ADR 0495 (decisions 1
 *                     and 3); ADR 0182 (integration tier); ADR 0022; ADR 0269; skill `security-tenancy-isolation-test`.
 */
import { mintPublicId, type PublicId } from "@stackra/contracts";
import { compileMigration } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { isRefusal } from "@stackra/errors";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import { TenantScopeMismatchError } from "@stackra/tenancy";
import {
  BelongsToTenantMacro,
  CallIsolationDriver,
  TenantIsolationService,
} from "@stackra/tenancy/node";
import { fakeTenantId, tenantActor, tenantIsolationOptions } from "@stackra/tenancy/testing";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { CreateAutomationPrincipalsMigration } from "#node/database/migrations/0005-create-automation-principals.migration";
import { PostgresAutomationPrincipalsDriver } from "#node/drivers/postgres-automation-principals.driver";

const postgres = usePostgres({
  entities: [],
  migrations: [
    compileMigration(CreateAutomationPrincipalsMigration, {
      schema: "identity",
      createsSchema: true,
      macros: [BelongsToTenantMacro],
    }),
  ],
});

/** The role the service connects as: no superuser, no `BYPASSRLS`, not the tables' owner. */
const { role: ROLE } = tenantIsolationOptions();

beforeAll(async () => {
  const em = postgres.database.em();
  await em.execute(
    `do $$ begin if not exists (select 1 from pg_roles where rolname = '${ROLE}') then create role "${ROLE}" nologin nobypassrls; end if; end $$`,
  );
  await em.execute(`grant usage on schema "identity" to "${ROLE}"`);
  await em.execute(
    `grant select, insert, update, delete on all tables in schema "identity" to "${ROLE}"`,
  );
});

/** Runs `work` as the call of tenant `scope`, through the real isolation, as the service role. */
const within = <T>(scope: PublicId<"scp">, work: () => Promise<T>): Promise<T> =>
  new CallIsolationDriver(
    postgres.database,
    new TenantIsolationService(postgres.database),
    new MemoryScopeTreeDriver(),
  ).run(
    tenantActor(scope),
    undefined,
    async () => {
      await postgres.database.em().execute(`set local role "${ROLE}"`);
      return work();
    },
    { readOnly: false },
  );

/** Runs `sql` as the service role in a transaction that sets no tenant. */
const unscoped = (sql: string): Promise<unknown> =>
  postgres.database.transaction(async () => {
    const em = postgres.database.em();
    await em.execute(`set local role "${ROLE}"`);
    return em.execute(sql);
  });

/** Runs `sql` in the running transaction. */
const run = (sql: string, params: readonly unknown[] = []): Promise<unknown> =>
  postgres.database.em().execute(sql, [...params]);

/** The driver over the real table. */
const principals = () =>
  new PostgresAutomationPrincipalsDriver(
    postgres.database,
    new TenantIsolationService(postgres.database),
  );

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("automation principal store isolation on Postgres", { timeout: 60_000 }, () => {
  it("never lists tenant A's principals to tenant B", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const actor = await within(a, () =>
      principals().mint({ automationId: "aut_1", scopeId: a, name: "Welcome" }),
    );
    expect(await within(b, () => run('select id from "identity"."automation_principals"'))).toEqual(
      [],
    );
    expect(await within(a, () => run('select id from "identity"."automation_principals"'))).toEqual(
      [{ id: actor.id }],
    );
  });

  it("changes nothing when B revokes A's principal", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const actor = await within(a, () =>
      principals().mint({ automationId: "aut_1", scopeId: a, name: "Welcome" }),
    );
    await within(b, () => principals().revoke(actor.id));
    expect(
      await within(a, () =>
        run('select revoked_at from "identity"."automation_principals" where id = ?', [actor.id]),
      ),
    ).toEqual([{ revoked_at: null }]);
  });

  it("lets B read, change or delete none of A's principals, by the policy alone", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const actor = await within(a, () =>
      principals().mint({ automationId: "aut_1", scopeId: a, name: "Welcome" }),
    );
    expect(
      await within(b, () =>
        run('select id from "identity"."automation_principals" where id = ?', [actor.id]),
      ),
    ).toEqual([]);
    expect(
      await within(b, () =>
        run(
          `update "identity"."automation_principals" set name = 'Taken' where id = ? returning id`,
          [actor.id],
        ),
      ),
    ).toEqual([]);
    expect(
      await within(b, () =>
        run('delete from "identity"."automation_principals" where id = ? returning id', [actor.id]),
      ),
    ).toEqual([]);
    expect(
      await within(a, () =>
        run('select name from "identity"."automation_principals" where id = ?', [actor.id]),
      ),
    ).toEqual([{ name: "Welcome" }]);
  });

  it("refuses a row written for another tenant, by the policy", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    await expect(
      within(b, () =>
        run(
          'insert into "identity"."automation_principals" (id, tenant_id, automation_id, name) values (?, ?, ?, ?)',
          [mintPublicId("prn"), a, "aut_1", "Welcome"],
        ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("refuses, in the driver, an input of another tenant before any write", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const refused = await refusalOf(
      within(b, () => principals().mint({ automationId: "aut_1", scopeId: a, name: "Welcome" })),
    );
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(await within(a, () => run('select id from "identity"."automation_principals"'))).toEqual(
      [],
    );
  });

  it("returns no tenant's row without a tenant", async () => {
    const a = fakeTenantId();
    await within(a, () =>
      principals().mint({ automationId: "aut_1", scopeId: a, name: "Welcome" }),
    );
    expect(
      await unscoped(
        'select count(*)::int as n from "identity"."automation_principals" where tenant_id is not null',
      ),
    ).toEqual([{ n: 0 }]);
  });

  it("mints one principal per automation and tenant, also for two mints at once", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const input = { automationId: "aut_1", scopeId: a, name: "Welcome" };
    const [first, second] = await Promise.all([
      within(a, () => principals().mint(input)),
      within(a, () => principals().mint(input)),
    ]);
    expect(second?.id).toBe(first?.id);
    const again = await within(a, () => principals().mint(input));
    expect(again).toEqual({ kind: "service", id: first?.id, scopeId: a });
    const inB = await within(b, () =>
      principals().mint({ automationId: "aut_1", scopeId: b, name: "Welcome" }),
    );
    expect(inB.id).not.toBe(first?.id);
  });

  it("mints a new principal after a revoke, keeping the revoked one", async () => {
    const a = fakeTenantId();
    const input = { automationId: "aut_1", scopeId: a, name: "Welcome" };
    const first = await within(a, () => principals().mint(input));
    await within(a, () => principals().revoke(first.id));
    const second = await within(a, () => principals().mint(input));
    expect(second.id).not.toBe(first.id);
    const rows = (await within(a, () =>
      run(
        'select id, revoked_at is not null as revoked from "identity"."automation_principals" order by id',
      ),
    )) as { id: string; revoked: boolean }[];
    expect(rows).toEqual([
      { id: first.id, revoked: true },
      { id: second.id, revoked: false },
    ]);
  });
});
