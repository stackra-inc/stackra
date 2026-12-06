/**
 * Stackra file contract:
 * Purpose: the tenant isolation test of the token store (ADR 0541 decision 6, second slice; ADR 0239 amendment, gap A;
 *          rule `tenancy` points 7 and 8), on real Postgres through `CallIsolationDriver` and as the service role, which
 *          has no `BYPASSRLS`, with `TenantTokenService` over the driver: tenant B never lists tenant A's tokens; B's
 *          revoke of A's token changes nothing; B cannot issue a token for A (`tenant_scope_mismatch`); a row written
 *          for another tenant is refused by the policy; a session with no tenant lists no row, and issuing or revoking
 *          there is refused (`tenant_required`); the anonymous lookup, with no tenant set, resolves a token to its
 *          tenant through `tenancy.find_tenant_token` for its own purpose only, never a malformed, unknown or revoked
 *          one; the function answers one hash, never a list.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so each call starts with `set local role` to the role of
 *           `tenantIsolationOptions()`, created here with the rights an app session has, `EXECUTE` on the schema's
 *           functions included. The migration creates the system-access role when missing and hands it the function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decision 6, second slice); ADR 0239 (decision 1; 2026-11-07 amendment, gap A); ADR
 *                     0495 (decisions 1 and 3); ADR 0182 (integration tier); ADR 0022; ADR 0269; skill
 *                     `security-tenancy-isolation-test`.
 */
import type { PublicId } from "@stackra/contracts";
import { compileMigration, registerModelPartners } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { isRefusal } from "@stackra/errors";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { TenantScopeMismatchError } from "#core/errors/tenant-scope-mismatch.error";
import { TenantTokenService } from "#core/services/tenant-token.service";
import { BelongsToTenantMacro } from "#node/database/macros/belongs-to-tenant.macro";
import { CreateIssuedTokensMigration } from "#node/database/migrations/0006-create-issued-tokens.migration";
import { CallIsolationDriver } from "#node/drivers/call-isolation.driver";
import { PostgresTenantTokensDriver } from "#node/drivers/postgres-tenant-tokens.driver";
import { TENANCY_ENTITIES } from "#node/entities.gen";
import { IssuedToken } from "#node/models/issued-token.model";
import { IssuedTokenService } from "#node/services/issued-token.service";
import { TenantIsolationService } from "#node/services/tenant-isolation.service";
import { fakeTenantId } from "#testing/functions/fake-tenant-id.function";
import { tenantActor } from "#testing/functions/tenant-actor.function";
import { tenantIsolationOptions } from "#testing/functions/tenant-isolation-options.function";

registerModelPartners([[IssuedTokenService, IssuedToken]]);

const postgres = usePostgres({
  entities: [...TENANCY_ENTITIES],
  migrations: [
    compileMigration(CreateIssuedTokensMigration, {
      schema: "tenancy",
      createsSchema: true,
      macros: [BelongsToTenantMacro],
    }),
  ],
});

/** The role the service connects as: no superuser, no `BYPASSRLS`, not the tables' owner. */
const { role: ROLE } = tenantIsolationOptions();

const PURPOSE = "calendar.feed";

beforeAll(async () => {
  const em = postgres.database.em();
  await em.execute(
    `do $$ begin if not exists (select 1 from pg_roles where rolname = '${ROLE}') then create role "${ROLE}" nologin nobypassrls; end if; end $$`,
  );
  await em.execute(`grant usage on schema "tenancy" to "${ROLE}"`);
  await em.execute(
    `grant select, insert, update, delete on all tables in schema "tenancy" to "${ROLE}"`,
  );
  await em.execute(`grant execute on all functions in schema "tenancy" to "${ROLE}"`);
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

/** Runs `work` as the service role in a transaction that sets no tenant: an anonymous call before resolution. */
const anonymously = <T>(work: () => Promise<T>): Promise<T> =>
  postgres.database.transaction(async () => {
    await postgres.database.em().execute(`set local role "${ROLE}"`);
    return work();
  });

/** The token rules over the real table. */
const tokens = () =>
  new TenantTokenService(new PostgresTenantTokensDriver(new IssuedTokenService()));

/** How many token rows the running session sees. */
async function visibleRows(): Promise<number> {
  const [row] = (await postgres.database
    .em()
    .execute('select count(*)::int as n from "tenancy"."issued_tokens"')) as { n: number }[];
  return row?.n ?? -1;
}

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("tenant tokens isolation on Postgres", { timeout: 60_000 }, () => {
  it("never lists tenant A's tokens to tenant B", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    await within(a, () => tokens().issue(a, PURPOSE));
    await within(a, () => tokens().issue(a, "share.link"));
    await within(b, () => tokens().issue(b, PURPOSE));
    expect(await within(a, visibleRows)).toBe(2);
    expect(await within(b, visibleRows)).toBe(1);
  });

  it("resolves a token anonymously, with no tenant set, for its own purpose only", async () => {
    const a = fakeTenantId();
    const token = await within(a, () => tokens().issue(a, PURPOSE));
    expect(await anonymously(() => tokens().resolve(token, PURPOSE))).toBe(a);
    expect(await anonymously(() => tokens().resolve(token, "share.link"))).toBeUndefined();
    expect(await anonymously(() => tokens().resolve(`ttk_${"0".repeat(64)}`, PURPOSE))).toBe(
      undefined,
    );
    expect(await anonymously(() => tokens().resolve("ttk_malformed", PURPOSE))).toBeUndefined();
  });

  it("changes nothing when B revokes A's token", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const token = await within(a, () => tokens().issue(a, PURPOSE));
    await within(b, () => tokens().revoke(token));
    expect(await anonymously(() => tokens().resolve(token, PURPOSE))).toBe(a);
    await within(a, () => tokens().revoke(token));
    expect(await anonymously(() => tokens().resolve(token, PURPOSE))).toBeUndefined();
  });

  it("refuses B issuing a token for A, keeping nothing", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const refused = await refusalOf(within(b, () => tokens().issue(a, PURPOSE)));
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(await within(a, visibleRows)).toBe(0);
    expect(await within(b, visibleRows)).toBe(0);
  });

  it("refuses a row written for another tenant, by the policy", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    await expect(
      within(b, () =>
        postgres.database
          .em()
          .execute(
            'insert into "tenancy"."issued_tokens" (id, tenant_id, token_hash, purpose, created_at, updated_at) values (?, ?, ?, ?, now(), now())',
            ["ttn_01j9z3k4m5n6p7q8r9s0t1v2x9", a, "b".repeat(64), PURPOSE],
          ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("lists no row without a tenant, and refuses issuing or revoking there", async () => {
    const a = fakeTenantId();
    const token = await within(a, () => tokens().issue(a, PURPOSE));
    expect(await anonymously(visibleRows)).toBe(0);
    expect(
      isRefusal(
        await refusalOf(anonymously(() => tokens().issue(a, PURPOSE))),
        TenantRequiredError,
      ),
    ).toBe(true);
    expect(
      isRefusal(await refusalOf(anonymously(() => tokens().revoke(token))), TenantRequiredError),
    ).toBe(true);
    expect(await anonymously(() => tokens().resolve(token, PURPOSE))).toBe(a);
  });

  it("answers one presented hash through the function, never a list", async () => {
    const a = fakeTenantId();
    await within(a, () => tokens().issue(a, PURPOSE));
    const listed = (await anonymously(() =>
      postgres.database.em().execute(`select * from "tenancy"."find_tenant_token"('')`),
    )) as unknown[];
    expect(listed).toEqual([]);
    await expect(
      anonymously(() =>
        postgres.database
          .em()
          .execute('select * from "tenancy"."find_tenant_token"(?, ?)', ["", ""]),
      ),
    ).rejects.toThrow();
  });
});
