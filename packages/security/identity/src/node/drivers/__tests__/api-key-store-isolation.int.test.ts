/**
 * Stackra file contract:
 * Purpose: the tenant isolation test of the API key store (ADR 0541 decisions 6 and 7.4), on real Postgres through
 *          `CallIsolationDriver` and as the service role, which has no `BYPASSRLS`: tenant B never lists or reads tenant
 *          A's keys; B's revoke of A's key changes nothing, nor does B's raw update or delete of it; a row written for
 *          another tenant is refused by the policy;
 *          the driver refuses a record of another tenant before any write; a session with no tenant reads no tenant's
 *          key (only the platform's), and a tenant never reads a platform key; the gateway finds a key by its hash
 *          before a tenant is known, through the system function, and reads it in the key's own tenant; a use moves
 *          `last_used_at` forward only, and a failed use record leaves the caller's transaction usable; the table
 *          refuses a key's text where the hash belongs.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so each call starts with `set local role` to the role of
 *           `tenantIsolationOptions()`, created here with the rights an app session has. The migration runs as the
 *           superuser, so the system functions' `EXECUTE` (granted to the migrating role, which in a deployment is the
 *           service's own) is granted to that role here.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decisions 6 and 7.4); ADR 0278 (decision 3); ADR 0239 (gaps A and C); ADR 0495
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

import type { ApiKeyRecord } from "#contracts/types/api-key-record.type";
import { hashApiKey } from "#core/functions/hash-api-key.function";
import { CreateApiKeysMigration } from "#node/database/migrations/0003-create-api-keys.migration";
import { PostgresApiKeyStoreDriver } from "#node/drivers/postgres-api-key-store.driver";

const postgres = usePostgres({
  entities: [],
  migrations: [
    compileMigration(CreateApiKeysMigration, {
      schema: "identity",
      createsSchema: true,
      macros: [BelongsToTenantMacro],
    }),
  ],
});

/** The role the service connects as: no superuser, no `BYPASSRLS`, not the tables' owner. */
const { role: ROLE } = tenantIsolationOptions();

const PRINCIPAL = "usr_01j9z3k4m5n6p7q8r9s0t1v2u1" as PublicId;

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
    `grant execute on function "identity"."api_key_by_hash"(varchar), "identity"."record_api_key_use"(varchar, timestamptz) to "${ROLE}"`,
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

/** Runs `work` as the service role in a transaction that sets no tenant: the gateway before it knows one. */
const unscoped = <T>(work: () => Promise<T>): Promise<T> =>
  postgres.database.transaction(async () => {
    await postgres.database.em().execute(`set local role "${ROLE}"`);
    return work();
  });

/** Runs `sql` in the running transaction. */
const run = (sql: string, params: readonly unknown[] = []): Promise<unknown> =>
  postgres.database.em().execute(sql, [...params]);

/** The driver over the real table. */
const keys = () =>
  new PostgresApiKeyStoreDriver(postgres.database, new TenantIsolationService(postgres.database));

/** A new key's text, its hash and a record of tenant `scope` (a platform key when absent). */
async function issued(scope?: PublicId<"scp">): Promise<{ text: string; record: ApiKeyRecord }> {
  const text = `stackra_sk_live_${crypto.randomUUID().replaceAll("-", "")}`;
  return {
    text,
    record: {
      id: mintPublicId("key"),
      hash: await hashApiKey(text),
      principal: PRINCIPAL,
      ...(scope === undefined ? {} : { scopeId: scope }),
      scopes: ["orders.read"],
      origins: [],
      mode: "live",
    },
  };
}

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("API key store isolation on Postgres", { timeout: 60_000 }, () => {
  it("never lists or reads tenant A's keys to tenant B", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const { record } = await issued(a);
    await within(a, () => keys().add(record));
    expect(await within(b, () => run('select id from "identity"."api_keys"'))).toEqual([]);
    expect(
      await within(b, () => run('select id from "identity"."api_keys" where id = ?', [record.id])),
    ).toEqual([]);
    expect(await within(a, () => run('select id from "identity"."api_keys"'))).toEqual([
      { id: record.id },
    ]);
  });

  it("changes nothing when B revokes A's key", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const { record } = await issued(a);
    await within(a, () => keys().add(record));
    await expect(within(b, () => keys().revoke(record.id, new Date()))).resolves.toBe(false);
    expect(
      await within(a, () =>
        run('select revoked_at from "identity"."api_keys" where id = ?', [record.id]),
      ),
    ).toEqual([{ revoked_at: null }]);
    await expect(within(a, () => keys().revoke(record.id, new Date()))).resolves.toBe(true);
  });

  it("lets B change or delete none of A's keys, by the policy alone", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const { record } = await issued(a);
    await within(a, () => keys().add(record));
    expect(
      await within(b, () =>
        run(
          `update "identity"."api_keys" set scopes = '["*"]'::jsonb, revoked_at = null where id = ? returning id`,
          [record.id],
        ),
      ),
    ).toEqual([]);
    expect(
      await within(b, () =>
        run('delete from "identity"."api_keys" where id = ? returning id', [record.id]),
      ),
    ).toEqual([]);
    expect(
      await within(a, () =>
        run('select scopes from "identity"."api_keys" where id = ?', [record.id]),
      ),
    ).toEqual([{ scopes: ["orders.read"] }]);
  });

  it("refuses a row written for another tenant, by the policy", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const { record } = await issued(a);
    await expect(
      within(b, () =>
        run(
          'insert into "identity"."api_keys" (id, tenant_id, key_hash, principal_id) values (?, ?, ?, ?)',
          [record.id, a, record.hash, PRINCIPAL],
        ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("refuses, in the driver, a record of another tenant before any write", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const { record } = await issued(a);
    const refused = await refusalOf(within(b, () => keys().add(record)));
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(await within(a, () => run('select id from "identity"."api_keys"'))).toEqual([]);
  });

  it("shows a session with no tenant no tenant's key, and a tenant no platform key", async () => {
    const a = fakeTenantId();
    const scopedKey = await issued(a);
    const platformKey = await issued();
    await within(a, () => keys().add(scopedKey.record));
    await unscoped(() => keys().add(platformKey.record));
    // other cases keep platform keys too, so the platform session's list is checked by membership
    const platformSeen = await unscoped(() =>
      run('select id, tenant_id as scope_id from "identity"."api_keys"'),
    );
    expect(platformSeen).toContainEqual({ id: platformKey.record.id, scope_id: null });
    expect(
      (platformSeen as { scope_id: string | null }[]).every((row) => row.scope_id === null),
    ).toBe(true);
    expect(await within(a, () => run('select id from "identity"."api_keys"'))).toEqual([
      { id: scopedKey.record.id },
    ]);
  });

  it("finds a key by its hash before a tenant is known, read in the key's own tenant", async () => {
    const a = fakeTenantId();
    const scopedKey = await issued(a);
    const platformKey = await issued();
    await within(a, () => keys().add(scopedKey.record));
    await unscoped(() => keys().add(platformKey.record));
    const found = await unscoped(async () => {
      const record = await keys().findByHash(await hashApiKey(scopedKey.text));
      // the lookup put the gateway's own (empty) tenant back once the row was read
      const [setting] = (await run("select current_setting('app.tenant_id', true) as t")) as {
        t: string | null;
      }[];
      return { record, setting: setting?.t ?? "" };
    });
    expect(found.record).toMatchObject({
      id: scopedKey.record.id,
      scopeId: a,
      principal: PRINCIPAL,
      scopes: ["orders.read"],
      mode: "live",
    });
    expect(found.setting).toBe("");
    const platform = await unscoped(() => keys().findByHash(platformKey.record.hash));
    expect(platform?.id).toBe(platformKey.record.id);
    expect(platform?.scopeId).toBeUndefined();
    await expect(unscoped(() => keys().findByHash("f".repeat(64)))).resolves.toBeUndefined();
  });

  it("moves last_used_at forward only, before a tenant is known", async () => {
    const a = fakeTenantId();
    const { record } = await issued(a);
    await within(a, () => keys().add(record));
    const later = new Date("2026-12-06T12:00:00.000Z");
    await unscoped(() => keys().recordUse(record.id, later));
    await unscoped(() => keys().recordUse(record.id, new Date("2026-12-06T09:00:00.000Z")));
    const found = await unscoped(() => keys().findByHash(record.hash));
    expect(found?.lastUsedAt).toEqual(later);
  });

  it("leaves the caller's transaction usable when a use record fails", async () => {
    const a = fakeTenantId();
    const { record } = await issued(a);
    await within(a, () => keys().add(record));
    const after = await unscoped(async () => {
      // a read-only transaction refuses the recorder's UPDATE: only the recorder's savepoint rolls back
      await run("set transaction read only");
      await expect(keys().recordUse(record.id, new Date())).rejects.toThrow(/read-only/);
      return run("select 1 as ok");
    });
    expect(after).toEqual([{ ok: 1 }]);
  });

  it("refuses a key's text where the hash belongs", async () => {
    const a = fakeTenantId();
    const { text, record } = await issued(a);
    await expect(
      within(a, () =>
        run(
          `insert into "identity"."api_keys" (id, tenant_id, key_hash, principal_id) values (?, nullif(current_setting('app.tenant_id', true), ''), ?, ?)`,
          [record.id, text.slice(0, 64), PRINCIPAL],
        ),
      ),
    ).rejects.toThrow(/ck_api_keys_key_hash/);
    await expect(within(a, () => keys().add({ ...record, hash: text }))).rejects.toThrow(
      /Only the SHA-256/,
    );
  });
});
