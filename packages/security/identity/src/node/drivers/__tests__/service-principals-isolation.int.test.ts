/**
 * Stackra file contract:
 * Purpose: the tenant isolation test of the service principal store (ADR 0541 decisions 6 and 7.4), on real Postgres
 *          through `CallIsolationDriver` and as the service role, which has no `BYPASSRLS`: tenant B never lists or
 *          reads tenant A's principals; B cannot change or delete A's principal; a row written for another tenant is
 *          refused by the policy; the driver refuses a principal of another tenant before any write, and B cannot take
 *          A's subject; a session with no tenant reads no tenant's principal (only the platform's); an inbound token's
 *          subject is found before a tenant is known, through the system function, and read in the principal's own
 *          tenant; seeding the same principal again updates its key.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so each call starts with `set local role` to the role of
 *           `tenantIsolationOptions()`, created here with the rights an app session has. The migration runs as the
 *           superuser, so the system function's `EXECUTE` (granted to the migrating role, which in a deployment is the
 *           service's own) is granted to that role here.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decisions 6 and 7.4); ADR 0209 (decision 3); ADR 0239 (gaps A and C); ADR 0495
 *                     (decisions 1 and 3); ADR 0182 (integration tier); ADR 0022; ADR 0269; skill
 *                     `security-tenancy-isolation-test`.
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

import { CreateServicePrincipalsMigration } from "#node/database/migrations/0004-create-service-principals.migration";
import { PostgresServicePrincipalsDriver } from "#node/drivers/postgres-service-principals.driver";

const postgres = usePostgres({
  entities: [],
  migrations: [
    compileMigration(CreateServicePrincipalsMigration, {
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
  await em.execute(
    `grant execute on function "identity"."service_principal_by_subject"(varchar) to "${ROLE}"`,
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

/** Runs `work` as the service role in a transaction that sets no tenant: an inbound call before it has one. */
const unscoped = <T>(work: () => Promise<T>): Promise<T> =>
  postgres.database.transaction(async () => {
    await postgres.database.em().execute(`set local role "${ROLE}"`);
    return work();
  });

/** Runs `sql` in the running transaction. */
const run = (sql: string, params: readonly unknown[] = []): Promise<unknown> =>
  postgres.database.em().execute(sql, [...params]);

/** The driver over the real table. */
const principals = () =>
  new PostgresServicePrincipalsDriver(
    postgres.database,
    new TenantIsolationService(postgres.database),
  );

/** A fresh provider subject. */
const subject = (): string => String(Math.floor(Math.random() * 1e17));

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("service principal store isolation on Postgres", { timeout: 60_000 }, () => {
  it("never lists or reads tenant A's principals to tenant B", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const id = mintPublicId("svc");
    await within(a, () => principals().put(subject(), { id, key: "ship.shipping", scopeId: a }));
    expect(await within(b, () => run('select id from "identity"."service_principals"'))).toEqual(
      [],
    );
    expect(await within(a, () => run('select id from "identity"."service_principals"'))).toEqual([
      { id },
    ]);
  });

  it("lets B change or delete none of A's principals", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const id = mintPublicId("svc");
    await within(a, () => principals().put(subject(), { id, key: "ship.shipping", scopeId: a }));
    expect(
      await within(b, () =>
        run(
          `update "identity"."service_principals" set service_key = 'evil.service' where id = ? returning id`,
          [id],
        ),
      ),
    ).toEqual([]);
    expect(
      await within(b, () =>
        run('delete from "identity"."service_principals" where id = ? returning id', [id]),
      ),
    ).toEqual([]);
    expect(
      await within(a, () => run('select service_key from "identity"."service_principals"')),
    ).toEqual([{ service_key: "ship.shipping" }]);
  });

  it("refuses a row written for another tenant, by the policy", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    await expect(
      within(b, () =>
        run(
          'insert into "identity"."service_principals" (id, tenant_id, subject, service_key) values (?, ?, ?, ?)',
          [mintPublicId("svc"), a, subject(), "ship.shipping"],
        ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("refuses, in the driver, a principal of another tenant, and B cannot take A's subject", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const refused = await refusalOf(
      within(b, () =>
        principals().put(subject(), { id: mintPublicId("svc"), key: "ship.shipping", scopeId: a }),
      ),
    );
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    const held = subject();
    const id = mintPublicId("svc");
    await within(a, () => principals().put(held, { id, key: "ship.shipping", scopeId: a }));
    await expect(
      within(b, () =>
        principals().put(held, { id: mintPublicId("svc"), key: "pay.payments", scopeId: b }),
      ),
    ).rejects.toThrow();
    await expect(unscoped(() => principals().bySubject(held))).resolves.toEqual({
      id,
      key: "ship.shipping",
      scopeId: a,
    });
  });

  it("shows a session with no tenant no tenant's principal, only the platform's", async () => {
    const a = fakeTenantId();
    const scopedOne = mintPublicId("svc");
    const platformOne = mintPublicId("svc");
    await within(a, () =>
      principals().put(subject(), { id: scopedOne, key: "ship.shipping", scopeId: a }),
    );
    await unscoped(() => principals().put(subject(), { id: platformOne, key: "os.identity" }));
    const seen = (await unscoped(() =>
      run('select id, tenant_id as scope_id from "identity"."service_principals"'),
    )) as { id: string; scope_id: string | null }[];
    expect(seen).toContainEqual({ id: platformOne, scope_id: null });
    expect(seen.every((row) => row.scope_id === null)).toBe(true);
    expect(await within(a, () => run('select id from "identity"."service_principals"'))).toEqual([
      { id: scopedOne },
    ]);
  });

  it("finds a token's subject before a tenant is known, read in the principal's own tenant", async () => {
    const a = fakeTenantId();
    const id = mintPublicId("svc");
    const sub = subject();
    await within(a, () => principals().put(sub, { id, key: "ship.shipping", scopeId: a }));
    await expect(unscoped(() => principals().bySubject(sub))).resolves.toEqual({
      id,
      key: "ship.shipping",
      scopeId: a,
    });
    await expect(unscoped(() => principals().bySubject(subject()))).resolves.toBeUndefined();
  });

  it("updates the key when the same principal is seeded again", async () => {
    const a = fakeTenantId();
    const id = mintPublicId("svc");
    const sub = subject();
    await within(a, () => principals().put(sub, { id, key: "ship.shipping", scopeId: a }));
    await within(a, () => principals().put(sub, { id, key: "ship.fulfilment", scopeId: a }));
    await expect(unscoped(() => principals().bySubject(sub))).resolves.toEqual({
      id,
      key: "ship.fulfilment",
      scopeId: a,
    });
  });
});
