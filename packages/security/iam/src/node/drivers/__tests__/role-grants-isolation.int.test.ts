/**
 * Stackra file contract:
 * Purpose: the tenant isolation test of the role grant store (ADR 0541 decisions 6 and 7.3, rule `tenancy` points 7 and
 *          8, skill `security-tenancy-isolation-test`), on real Postgres as the service role, which has no `BYPASSRLS`:
 *          tenant B never lists or reads tenant A's grants; B's grant or revocation at A's node, or at A's node id
 *          given under B's own path (a client-supplied reference), is `not_found` and leaves A's grant as it was;
 *          B's raw update or delete of A's rows touches none; a row written for another tenant is refused by the
 *          policy; a session with no tenant reads no tenant's grant (fail-closed), and an operator grant written in a
 *          platform call is never seen by a tenant; a session granted at one branch lists, reads, writes and revokes
 *          only the grants at or below that branch, by the driver and by the policy; a tenant call with no granted
 *          scope cannot grant; a write is idempotent and renews an expired grant.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers; the compiled 0001 and 0002 migrations create
 *           the schema and the table. The container's user is a superuser, which row security never restricts, so each
 *           call starts with `set local role` to the role of `tenantIsolationOptions()`, created here with the rights
 *           an app session has. Each call runs in `Database.withScope` (the granted paths) and
 *           `TenantIsolationService.withTenant` (the tenant), as `CallIsolationDriver` composes them. The scope tree is
 *           a seeded memory tree, so the subtree refusals here are the driver's and the policy's, not the tree's row
 *           security. Every test uses fresh tenants and principals, because the file shares one database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decisions 6 and 7.3); ADR 0239; ADR 0347; ADR 0495 (decisions 1 and 3); ADR 0208
 *                     (decisions 1 and 2); ADR 0182 (integration tier); ADR 0022; ADR 0269.
 */
import { Driver } from "@stackra/container";
import { type Actor, ActorKind, Clock, type PublicId, type ScopeRef } from "@stackra/contracts";
import { compileMigration } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { isRefusal, NotFoundError } from "@stackra/errors";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import { TenantIsolationService } from "@stackra/tenancy/node";
import { fakeTenantId, tenantActor, tenantIsolationOptions } from "@stackra/tenancy/testing";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { CreatePolicySnapshotsMigration } from "#node/database/migrations/0001-create-policy-snapshots.migration";
import { CreateRoleGrantsMigration } from "#node/database/migrations/0002-create-role-grants.migration";
import { PostgresRoleGrantsDriver } from "#node/drivers/postgres-role-grants.driver";

const postgres = usePostgres({
  entities: [],
  migrations: [
    compileMigration(CreatePolicySnapshotsMigration, { schema: "iam", createsSchema: true }),
    compileMigration(CreateRoleGrantsMigration, { schema: "iam" }),
  ],
});

/** The role the service connects as: no superuser, no `BYPASSRLS`, not the tables' owner. */
const { role: ROLE } = tenantIsolationOptions();

const NOW = new Date("2026-12-06T10:00:00.000Z");
const ROOT: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2r0", path: "platform" };
const APP: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2p0", path: "platform.app" };

/** The platform's own caller: a system actor with no tenant (the operator bootstrap's credential). */
const PLATFORM: Actor = { kind: ActorKind.System, id: "sys_iam_isolation_test" };

/** A clock stopped at `NOW`. */
class FixedClockDriver extends Driver(Clock) {
  /** Always `NOW`. */
  now(): Date {
    return new Date(NOW);
  }
}

/** Every node a test made, so the store's tree shows it. */
const nodes: ScopeRef[] = [ROOT, APP];

/** A fresh node under `parent`, its label derived from its id. */
function nodeUnder(parent: ScopeRef): ScopeRef {
  const id = fakeTenantId();
  const node = { id, path: `${parent.path}.n${id.slice(4).toLowerCase()}` };
  nodes.push(node);
  return node;
}

/** A fresh principal. */
const principal = (): PublicId<"usr"> => fakeTenantId().replace("scp_", "usr_") as PublicId<"usr">;

/** The store over the real table, with a tree that shows every node made so far. */
const store = () =>
  new PostgresRoleGrantsDriver(
    postgres.database,
    new MemoryScopeTreeDriver().seed(
      nodes.map((node) => ({ ...node, level: "x", name: node.path })),
    ),
    new FixedClockDriver(),
  );

beforeAll(async () => {
  const em = postgres.database.em();
  await em.execute(
    `do $$ begin if not exists (select 1 from pg_roles where rolname = '${ROLE}') then create role "${ROLE}" nologin nobypassrls; end if; end $$`,
  );
  await em.execute(`grant usage on schema "iam" to "${ROLE}"`);
  await em.execute(
    `grant select, insert, update, delete on all tables in schema "iam" to "${ROLE}"`,
  );
});

/**
 * Runs `work` as a call owned by `owner` (a tenant's node; the platform when absent) granted `granted`, through the
 * real settings, as the service role.
 */
const within = <T>(
  owner: ScopeRef | undefined,
  granted: readonly ScopeRef[],
  work: () => Promise<T>,
): Promise<T> =>
  postgres.database.withScope(granted, async () => {
    await postgres.database.em().execute(`set local role "${ROLE}"`);
    return new TenantIsolationService(postgres.database).withTenant(
      owner === undefined ? PLATFORM : tenantActor(owner.id as PublicId<"scp">),
      work,
    );
  });

/** Runs `sql` as the service role in a transaction that sets no tenant and no granted path. */
const unwrapped = (sql: string, params: readonly unknown[] = []): Promise<unknown> =>
  postgres.database.transaction(async () => {
    const em = postgres.database.em();
    await em.execute(`set local role "${ROLE}"`);
    return em.execute(sql, [...params]);
  });

/** Runs raw `sql` in `within`'s session. */
const raw = (sql: string, params: readonly unknown[]) => () =>
  postgres.database.em().execute(sql, [...params]) as Promise<unknown[]>;

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

/** Two fresh tenants under the product node. */
const twoOwners = () => [nodeUnder(APP), nodeUnder(APP)] as const;

describe("role grants isolation on Postgres", { timeout: 60_000 }, () => {
  it("never lists or reads tenant A's grants to tenant B", async () => {
    const [a, b] = twoOwners();
    const [ada, bob] = [principal(), principal()];
    expect(await within(a, [a], () => store().grant(ada, { role: "owner", scope: a }))).toBe(true);
    expect(await within(b, [b], () => store().grant(bob, { role: "owner", scope: b }))).toBe(true);
    const seen = await within(b, [b], () => store().list({}));
    expect(seen.items.map((held) => held.principal)).toEqual([bob]);
    expect(await within(b, [b], () => store().held(ada))).toEqual([]);
    const own = await within(a, [a], () => store().list({}));
    expect(own.items.map((held) => [held.principal, held.role, held.scope])).toEqual([
      [ada, "owner", a],
    ]);
  });

  it("answers not_found to B's grant or revocation at A's node and leaves A's grant as it was", async () => {
    const [a, b] = twoOwners();
    const ada = principal();
    await within(a, [a], () => store().grant(ada, { role: "owner", scope: a }));
    const granted = await refusalOf(
      within(b, [b], () => store().grant(principal(), { role: "owner", scope: a })),
    );
    expect(isRefusal(granted, NotFoundError)).toBe(true);
    const revoked = await refusalOf(within(b, [b], () => store().revoke(ada, "owner", a)));
    expect(isRefusal(revoked, NotFoundError)).toBe(true);
    // a client-supplied reference that names A's node under B's own path is refused, never stored in either tenant
    const spoofed = await refusalOf(
      within(b, [b], () =>
        store().grant(principal(), { role: "owner", scope: { id: a.id, path: b.path } }),
      ),
    );
    expect(isRefusal(spoofed, NotFoundError)).toBe(true);
    expect((await within(b, [b], () => store().list({}))).items).toEqual([]);
    expect(await within(a, [a], () => store().held(ada))).toEqual([{ role: "owner", scope: a }]);
  });

  it("touches none of A's rows by B's raw update or delete", async () => {
    const [a, b] = twoOwners();
    const ada = principal();
    await within(a, [a], () => store().grant(ada, { role: "owner", scope: a }));
    const changed = await within(
      b,
      [b],
      raw('update "iam"."role_grants" set role = ? where principal = ? returning id', [
        "admin",
        ada,
      ]),
    );
    expect(changed).toEqual([]);
    const removed = await within(
      b,
      [b],
      raw('delete from "iam"."role_grants" where principal = ? returning id', [ada]),
    );
    expect(removed).toEqual([]);
    expect(await within(a, [a], () => store().held(ada))).toEqual([{ role: "owner", scope: a }]);
  });

  it("refuses a row written for another tenant, by the policy", async () => {
    const [a, b] = twoOwners();
    await expect(
      within(
        b,
        [b],
        raw(
          'insert into "iam"."role_grants" (id, tenant_id, principal, role, scope_id, scope_path, created_at, updated_at) values (?, ?, ?, ?, ?, ?::ltree, now(), now())',
          ["rgr_01j9z3k4m5n6p7q8r9s0t1v2x9", a.id, principal(), "owner", b.id, b.path],
        ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("reads no tenant's grant in a session with no tenant (fail-closed)", async () => {
    const [a] = twoOwners();
    await within(a, [a], () => store().grant(principal(), { role: "owner", scope: a }));
    expect(
      await unwrapped(
        'select count(*)::int as n from "iam"."role_grants" where tenant_id is not null',
      ),
    ).toEqual([{ n: 0 }]);
    expect(
      await unwrapped('select count(*)::int as n from "iam"."role_grants" where tenant_id = ?', [
        a.id,
      ]),
    ).toEqual([{ n: 0 }]);
    const platform = await within(undefined, [], () => store().list({ limit: 100 }));
    expect(platform.items.filter((held) => held.scope.path.startsWith(a.path))).toEqual([]);
  });

  it("keeps an operator grant, written in a platform call, out of every tenant's sight", async () => {
    const [a] = twoOwners();
    const operator = principal();
    expect(
      await within(undefined, [], () => store().grant(operator, { role: "owner", scope: ROOT })),
    ).toBe(true);
    expect(await within(undefined, [], () => store().held(operator))).toEqual([
      { role: "owner", scope: ROOT },
    ]);
    expect(await within(a, [a], () => store().held(operator))).toEqual([]);
  });

  it("refuses a grant from a tenant call that runs in no granted scope", async () => {
    const [a] = twoOwners();
    const refused = await refusalOf(
      within(a, [], () => store().grant(principal(), { role: "owner", scope: a })),
    );
    expect(isRefusal(refused, NotFoundError)).toBe(true);
  });

  it("shows a branch-scoped session only its subtree, by the driver and by the policy", async () => {
    const [a] = twoOwners();
    const [north, south] = [nodeUnder(a), nodeUnder(a)];
    const [nadia, sami] = [principal(), principal()];
    await within(a, [a], () => store().grant(nadia, { role: "clerk", scope: north }));
    await within(a, [a], () => store().grant(sami, { role: "clerk", scope: south }));

    const listed = await within(a, [north], () => store().list({}));
    expect(listed.items.map((held) => held.principal)).toEqual([nadia]);
    expect(await within(a, [north], () => store().held(sami))).toEqual([]);
    const revoked = await refusalOf(within(a, [north], () => store().revoke(sami, "clerk", south)));
    expect(isRefusal(revoked, NotFoundError)).toBe(true);
    const granted = await refusalOf(
      within(a, [north], () => store().grant(principal(), { role: "clerk", scope: south })),
    );
    expect(isRefusal(granted, NotFoundError)).toBe(true);

    const changed = await within(
      a,
      [north],
      raw('update "iam"."role_grants" set role = ? where principal = ? returning id', [
        "admin",
        sami,
      ]),
    );
    expect(changed).toEqual([]);
    await expect(
      within(
        a,
        [north],
        raw(
          'insert into "iam"."role_grants" (id, tenant_id, principal, role, scope_id, scope_path, created_at, updated_at) values (?, ?, ?, ?, ?, ?::ltree, now(), now())',
          ["rgr_01j9z3k4m5n6p7q8r9s0t1v2y9", a.id, principal(), "clerk", south.id, south.path],
        ),
      ),
    ).rejects.toThrow(/row-level security/i);

    const whole = await within(a, [a], () => store().list({}));
    expect(whole.items.map((held) => [held.principal, held.role]).sort()).toEqual(
      [
        [nadia, "clerk"],
        [sami, "clerk"],
      ].sort(),
    );
  });

  it("writes once, and renews an expired grant", async () => {
    const [a] = twoOwners();
    const ada = principal();
    const lapsed = new Date(NOW.getTime() - 24 * 60 * 60 * 1000);
    expect(await within(a, [a], () => store().grant(ada, { role: "owner", scope: a }))).toBe(true);
    expect(await within(a, [a], () => store().grant(ada, { role: "owner", scope: a }))).toBe(false);
    expect(
      await within(a, [a], () =>
        store().grant(ada, { role: "auditor", scope: a, expiresAt: lapsed }),
      ),
    ).toBe(true);
    expect(await within(a, [a], () => store().held(ada))).toEqual([{ role: "owner", scope: a }]);
    expect(await within(a, [a], () => store().grant(ada, { role: "auditor", scope: a }))).toBe(
      true,
    );
    expect(await within(a, [a], () => store().held(ada))).toEqual([
      { role: "auditor", scope: a },
      { role: "owner", scope: a },
    ]);
  });
});
