/**
 * Stackra file contract:
 * Purpose: the tenant isolation test of the profile store (ADR 0541 decisions 3 and 6, second slice; rule `tenancy`
 *          points 7 and 8), on real Postgres through `CallIsolationDriver` and as the service role, which has no
 *          `BYPASSRLS`: tenant B never reads tenant A's profile; B's update reaches no profile of A's and leaves A's as
 *          it was; a row written for another tenant is refused by the policy; a read with no tenant returns no row and
 *          the driver refuses it (`tenant_required`); one profile per tenant; an update merges the named fields and an
 *          invalid one changes nothing.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so each call starts with `set local role` to the role of
 *           `tenantIsolationOptions()`, created here with the rights an app session has.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decisions 3 and 6, second slice); ADR 0239; ADR 0495 (decisions 1 and 3); ADR 0182
 *                     (integration tier); ADR 0022; ADR 0269; skill `security-tenancy-isolation-test`.
 */
import type { PublicId } from "@stackra/contracts";
import { compileMigration, registerModelPartners } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { isRefusal, NotFoundError } from "@stackra/errors";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { BelongsToTenantMacro } from "#node/database/macros/belongs-to-tenant.macro";
import { CreateProfilesMigration } from "#node/database/migrations/0005-create-profiles.migration";
import { CallIsolationDriver } from "#node/drivers/call-isolation.driver";
import { PostgresTenantProfileDriver } from "#node/drivers/postgres-tenant-profile.driver";
import { TENANCY_ENTITIES } from "#node/entities.gen";
import { Profile } from "#node/models/profile.model";
import { ProfileService } from "#node/services/profile.service";
import { TenantIsolationService } from "#node/services/tenant-isolation.service";
import { fakeTenantId } from "#testing/functions/fake-tenant-id.function";
import { tenantActor } from "#testing/functions/tenant-actor.function";
import { tenantIsolationOptions } from "#testing/functions/tenant-isolation-options.function";

registerModelPartners([[ProfileService, Profile]]);

const postgres = usePostgres({
  entities: [...TENANCY_ENTITIES],
  migrations: [
    compileMigration(CreateProfilesMigration, {
      schema: "tenancy",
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
  await em.execute(`grant usage on schema "tenancy" to "${ROLE}"`);
  await em.execute(
    `grant select, insert, update, delete on all tables in schema "tenancy" to "${ROLE}"`,
  );
});

/** Runs `work` as `tenant`'s call, through the real isolation, as the service role. */
const within = <T>(tenant: PublicId<"scp">, work: () => Promise<T>): Promise<T> =>
  new CallIsolationDriver(
    postgres.database,
    new TenantIsolationService(postgres.database),
    new MemoryScopeTreeDriver(),
  ).run(
    tenantActor(tenant),
    undefined,
    async () => {
      await postgres.database.em().execute(`set local role "${ROLE}"`);
      return work();
    },
    { readOnly: false },
  );

/** Runs `sql` as the service role in a transaction that sets no tenant. */
const withoutTenant = (sql: string): Promise<unknown> =>
  postgres.database.transaction(async () => {
    const em = postgres.database.em();
    await em.execute(`set local role "${ROLE}"`);
    return em.execute(sql);
  });

/** The driver over the real table. */
const profile = () => new PostgresTenantProfileDriver(new ProfileService());

/** Establishes the running call's tenant profile named `name`. */
const establish = (name: string) =>
  new ProfileService().establish({
    handle: name.toLowerCase(),
    name,
    market: "sa",
    defaultLocale: "ar-SA",
    timeZone: "Asia/Riyadh",
  });

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("tenant profile isolation on Postgres", { timeout: 60_000 }, () => {
  it("shows each tenant its own profile and never another's", async () => {
    const [a, b, c] = [fakeTenantId(), fakeTenantId(), fakeTenantId()];
    await within(a, () => establish("Acme"));
    await within(b, () => establish("Globex"));
    expect((await within(a, () => profile().get())).tenantId).toBe(a);
    expect((await within(b, () => profile().get())).name).toBe("Globex");
    const unseen = await refusalOf(within(c, () => profile().get()));
    expect(isRefusal(unseen, NotFoundError)).toBe(true);
  });

  it("lets B's update reach no profile of A's and leaves A's as it was", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    await within(a, () => establish("Acme"));
    const refused = await refusalOf(within(b, () => profile().update({ name: "Hijacked" })));
    expect(isRefusal(refused, NotFoundError)).toBe(true);
    expect((await within(a, () => profile().get())).name).toBe("Acme");
  });

  it("refuses a row written for another tenant, by the policy", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    await expect(
      within(b, () =>
        postgres.database
          .em()
          .execute(
            'insert into "tenancy"."profiles" (id, tenant_id, handle, name, market, default_locale, time_zone, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, now(), now())',
            ["tpf_01j9z3k4m5n6p7q8r9s0t1v2x9", a, "acme", "Acme", "sa", "ar-SA", "Asia/Riyadh"],
          ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("returns no row without a tenant, and the driver refuses to run without one", async () => {
    const a = fakeTenantId();
    await within(a, () => establish("Acme"));
    expect(await withoutTenant('select count(*)::int as n from "tenancy"."profiles"')).toEqual([
      { n: 0 },
    ]);
    expect(isRefusal(await refusalOf(profile().get()), TenantRequiredError)).toBe(true);
    expect(isRefusal(await refusalOf(profile().update({ name: "X" })), TenantRequiredError)).toBe(
      true,
    );
  });

  it("keeps one profile per tenant", async () => {
    const a = fakeTenantId();
    await within(a, () => establish("Acme"));
    await expect(within(a, () => establish("Acme Again"))).rejects.toThrow();
    expect((await within(a, () => profile().get())).name).toBe("Acme");
  });

  it("merges the named fields of an update and changes nothing on an invalid one", async () => {
    const a = fakeTenantId();
    await within(a, () => establish("Acme"));
    const updated = await within(a, () =>
      profile().update({
        legalName: "Acme Trading LLC",
        logo: { light: "https://cdn.example.com/acme.svg", dark: null },
        timeZone: "Europe/Rome",
      }),
    );
    expect([updated.name, updated.legalName, updated.logo.light, updated.timeZone]).toEqual([
      "Acme",
      "Acme Trading LLC",
      "https://cdn.example.com/acme.svg",
      "Europe/Rome",
    ]);
    await expect(
      within(a, () => profile().update({ name: "Renamed", timeZone: "Mars/Olympus" })),
    ).rejects.toBeInstanceOf(RangeError);
    expect((await within(a, () => profile().get())).name).toBe("Acme");
  });
});
