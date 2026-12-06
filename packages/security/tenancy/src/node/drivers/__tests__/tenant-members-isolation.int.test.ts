/**
 * Stackra file contract:
 * Purpose: the tenant isolation test of the members store (ADR 0541 decision 3, rule `tenancy` points 7 and 8), on
 *          real Postgres through `CallIsolationDriver` and as the service role, which has no `BYPASSRLS`: tenant B never
 *          lists tenant A's members or invitations; B's role change or removal of A's membership is `not_found` and
 *          leaves A's row as it was; B's revoke of A's invitation changes nothing; a row written for another tenant is
 *          refused by the policy; a read with no tenant returns no row and the driver refuses it (`tenant_required`);
 *          the last owner cannot be demoted or removed, also by two concurrent demotions; an invitation the unit of
 *          work did not stamp with a user is refused and nothing is kept; a pending invitation past its expiry reads
 *          as expired; pages walk by cursor.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so each call starts with `set local role` to the role of
 *           `tenantIsolationOptions()`, created here with the rights an app session has. Invitations are arranged
 *           with their sender set directly, because this harness registers no stamp subscriber.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decision 3); ADR 0239; ADR 0495 (decisions 1 and 3); ADR 0182 (integration tier);
 *                     ADR 0022; ADR 0269; skill `security-tenancy-isolation-test`.
 */
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import { Clock, type PublicId } from "@stackra/contracts";
import { compileMigration, registerModelPartners } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { isRefusal, NotFoundError } from "@stackra/errors";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { TenantMembersConfig } from "#config/tenant-members.config";
import { LastOwnerRefusedError } from "#core/errors/last-owner-refused.error";
import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { BelongsToTenantMacro } from "#node/database/macros/belongs-to-tenant.macro";
import { CreateMembershipsMigration } from "#node/database/migrations/0004-create-memberships.migration";
import { CallIsolationDriver } from "#node/drivers/call-isolation.driver";
import { PostgresTenantMembersDriver } from "#node/drivers/postgres-tenant-members.driver";
import { TENANCY_ENTITIES } from "#node/entities.gen";
import { Invitation } from "#node/models/invitation.model";
import { Membership } from "#node/models/membership.model";
import { InvitationService } from "#node/services/invitation.service";
import { MembershipService } from "#node/services/membership.service";
import { TenantIsolationService } from "#node/services/tenant-isolation.service";
import { fakeTenantId } from "#testing/functions/fake-tenant-id.function";
import { tenantActor } from "#testing/functions/tenant-actor.function";
import { tenantIsolationOptions } from "#testing/functions/tenant-isolation-options.function";

registerModelPartners([
  [MembershipService, Membership],
  [InvitationService, Invitation],
]);

const postgres = usePostgres({
  entities: [...TENANCY_ENTITIES],
  migrations: [
    compileMigration(CreateMembershipsMigration, {
      schema: "tenancy",
      createsSchema: true,
      macros: [BelongsToTenantMacro],
    }),
  ],
});

/** The role the service connects as: no superuser, no `BYPASSRLS`, not the tables' owner. */
const { role: ROLE } = tenantIsolationOptions();

const NOW = new Date("2026-12-06T10:00:00.000Z");
const SENDER = "usr_01j9z3k4m5n6p7q8r9s0t1v2s1" as PublicId<"usr">;

/** A clock stopped at `NOW`. */
class FixedClockDriver extends Driver(Clock) {
  /** Always `NOW`. */
  now(): Date {
    return new Date(NOW);
  }
}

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

/** The driver over the real tables, with outside-member roles `parent`. */
const members = () =>
  new PostgresTenantMembersDriver(
    new MembershipService(),
    new InvitationService(),
    buildConfig(TenantMembersConfig, { values: { externalRoles: ["parent"] } }),
    new FixedClockDriver(),
  );

/** A fresh user id. */
const userId = (): PublicId<"usr"> => fakeTenantId().replace("scp_", "usr_") as PublicId<"usr">;

/** Admits a user to the running call's tenant. */
const admit = (role: string, kind: "internal" | "external" = "internal") =>
  new MembershipService().admit(userId(), role, kind);

/** Stores a pending invitation in the running call's tenant, its sender set as the stamp would set it. */
async function arrangeInvitation(email: string, expiresAt: Date): Promise<PublicId<"inv">> {
  const em = postgres.database.em();
  const row = em.create(Invitation, {
    email,
    role: "staff",
    kind: "internal",
    expiresAt,
    createdBy: SENDER,
  } as never);
  await em.flush();
  return row.id;
}

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("tenant members isolation on Postgres", { timeout: 60_000 }, () => {
  it("never lists tenant A's members or invitations to tenant B", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const owner = await within(a, () => admit("owner"));
    await within(a, () => arrangeInvitation("ada@example.com", new Date("2027-01-01")));
    await within(b, () => admit("owner"));
    const seen = await within(b, () => members().list({}));
    expect(seen.items.map((member) => member.membershipId)).not.toContain(owner.membershipId);
    expect(seen.items).toHaveLength(1);
    expect((await within(b, () => members().invitations({}))).items).toEqual([]);
    const own = await within(a, () => members().list({}));
    expect(own.items.map((member) => member.membershipId)).toEqual([owner.membershipId]);
  });

  it("answers not_found to B's change or removal of A's membership and leaves it as it was", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    await within(a, () => admit("owner"));
    const staff = await within(a, () => admit("staff"));
    const changed = await refusalOf(
      within(b, () => members().changeRole({ membershipId: staff.membershipId, role: "admin" })),
    );
    expect(isRefusal(changed, NotFoundError)).toBe(true);
    const removed = await refusalOf(within(b, () => members().remove(staff.membershipId)));
    expect(isRefusal(removed, NotFoundError)).toBe(true);
    const own = await within(a, () => members().list({}));
    expect(own.items.find((member) => member.membershipId === staff.membershipId)?.role).toBe(
      "staff",
    );
  });

  it("changes nothing when B revokes A's invitation", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    const invitation = await within(a, () =>
      arrangeInvitation("ada@example.com", new Date("2027-01-01")),
    );
    await within(b, () => members().revokeInvitation(invitation));
    const own = await within(a, () => members().invitations({}));
    expect(own.items.map((sent) => [sent.id, sent.status])).toEqual([[invitation, "pending"]]);
  });

  it("refuses a row written for another tenant, by the policy", async () => {
    const [a, b] = [fakeTenantId(), fakeTenantId()];
    await expect(
      within(b, () =>
        postgres.database
          .em()
          .execute(
            'insert into "tenancy"."memberships" (id, tenant_id, user_id, role, kind, created_at, updated_at) values (?, ?, ?, ?, ?, now(), now())',
            ["mbr_01j9z3k4m5n6p7q8r9s0t1v2x9", a, userId(), "owner", "internal"],
          ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("returns no row without a tenant, and the driver refuses to run without one", async () => {
    const a = fakeTenantId();
    await within(a, () => admit("owner"));
    await within(a, () => arrangeInvitation("ada@example.com", new Date("2027-01-01")));
    expect(await withoutTenant('select count(*)::int as n from "tenancy"."memberships"')).toEqual([
      { n: 0 },
    ]);
    expect(await withoutTenant('select count(*)::int as n from "tenancy"."invitations"')).toEqual([
      { n: 0 },
    ]);
    const refused = await refusalOf(members().list({}));
    expect(isRefusal(refused, TenantRequiredError)).toBe(true);
  });

  it("keeps one owner: the last cannot be demoted or removed", async () => {
    const a = fakeTenantId();
    const owner = await within(a, () => admit("owner"));
    const demoted = await refusalOf(
      within(a, () => members().changeRole({ membershipId: owner.membershipId, role: "staff" })),
    );
    expect(isRefusal(demoted, LastOwnerRefusedError)).toBe(true);
    const removed = await refusalOf(within(a, () => members().remove(owner.membershipId)));
    expect(isRefusal(removed, LastOwnerRefusedError)).toBe(true);
  });

  it("lets only one of two concurrent demotions of the two owners through", async () => {
    const a = fakeTenantId();
    const first = await within(a, () => admit("owner"));
    const second = await within(a, () => admit("owner"));
    const outcomes = await Promise.allSettled(
      [first, second].map((owner) =>
        within(a, () => members().changeRole({ membershipId: owner.membershipId, role: "staff" })),
      ),
    );
    expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
    const rejected = outcomes.find((outcome) => outcome.status === "rejected");
    expect(isRefusal((rejected as PromiseRejectedResult).reason, LastOwnerRefusedError)).toBe(true);
    const roles = (await within(a, () => members().list({}))).items.map((member) => member.role);
    expect(roles.sort()).toEqual(["owner", "staff"]);
  });

  it("refuses an invitation the unit of work did not stamp with a user, keeping nothing", async () => {
    const a = fakeTenantId();
    await expect(
      within(a, () =>
        members().invite({ email: "ada@example.com", role: "staff", kind: "internal" }),
      ),
    ).rejects.toThrow(/sent by a user/);
    expect((await within(a, () => members().invitations({}))).items).toEqual([]);
  });

  it("reads a pending invitation past its expiry as expired", async () => {
    const a = fakeTenantId();
    await within(a, () => arrangeInvitation("old@example.com", new Date("2026-12-01")));
    const [sent] = (await within(a, () => members().invitations({}))).items;
    expect([sent?.status, sent?.invitedBy, sent?.email]).toEqual([
      "expired",
      SENDER,
      "old@example.com",
    ]);
  });

  it("walks the members page by page by cursor", async () => {
    const a = fakeTenantId();
    const admitted = [];
    for (const memberRole of ["owner", "staff", "staff"])
      admitted.push(await within(a, () => admit(memberRole)));
    const first = await within(a, () => members().list({ limit: 2 }));
    expect(first.items).toHaveLength(2);
    const second = await within(a, () =>
      members().list({ limit: 2, cursor: first.nextCursor ?? undefined }),
    );
    expect(second.nextCursor).toBeNull();
    expect([...first.items, ...second.items].map((member) => member.membershipId)).toEqual(
      admitted.map((member) => member.membershipId),
    );
  });
});
