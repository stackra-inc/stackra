/**
 * Stackra file contract:
 * Purpose: the tenant isolation test of the share store (ADR 0541 decisions 3 and 6, second slice; ADR 0343 decision
 *          1; rule `tenancy` points 7 and 8), on real Postgres through `CallIsolationDriver` and as the service role,
 *          which has no `BYPASSRLS`, with `TenantShareService` over the driver: a proposal gives the proposer and the
 *          receiver one copy each and an outsider none; the receiver's accept changes both copies; an outsider cannot
 *          read, list, accept or revoke the share; the receiver cannot create a share in the proposer's name, and the
 *          proposer cannot accept in the receiver's copy, through the rules or the store; a copy written for another
 *          tenant is refused by the policy, and a copy kept by a tenant that is not a party by the check; a session
 *          with no tenant reads no row and the driver refuses it (`tenant_required`); the fixed terms never change; a
 *          concurrent accept and revoke leave both copies alike.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers. The container's user is a superuser, which row
 *           security never restricts, so each call starts with `set local role` to the role of
 *           `tenantIsolationOptions()`, created here with the rights an app session has. The driver enters the other
 *           party's isolation inside the same transaction, as the store's system principal. Copies are counted as the
 *           container's user, outside every policy.
 * Runtime: node (vitest)
 * Governing contract: ADR 0541 (decisions 3 and 6, second slice); ADR 0343 (decisions 1, 5 and 7); ADR 0239; ADR 0495
 *                     (decisions 1 and 3); ADR 0182 (integration tier); ADR 0022; ADR 0269; skill
 *                     `security-tenancy-isolation-test`.
 */
import { Driver } from "@stackra/container";
import { Clock, type PublicId } from "@stackra/contracts";
import { compileMigration, registerModelPartners } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { isRefusal } from "@stackra/errors";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { RevokedCopy } from "#core/enums/revoked-copy.enum";
import { ShareStatus } from "#core/enums/share-status.enum";
import { ShareTransitionInvalidError } from "#core/errors/share-transition-invalid.error";
import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { TenantScopeMismatchError } from "#core/errors/tenant-scope-mismatch.error";
import { TransferCheck } from "#core/ports/transfer-check.port";
import { TenantShareService } from "#core/services/tenant-share.service";
import type { ShareProposal } from "#core/types/share-proposal.type";
import { BelongsToTenantMacro } from "#node/database/macros/belongs-to-tenant.macro";
import { CreateSharePartiesMigration } from "#node/database/migrations/0008-create-share-parties.migration";
import { CallIsolationDriver } from "#node/drivers/call-isolation.driver";
import { PostgresTenantSharesDriver } from "#node/drivers/postgres-tenant-shares.driver";
import { TENANCY_ENTITIES } from "#node/entities.gen";
import { ShareParty } from "#node/models/share-party.model";
import { SharePartyService } from "#node/services/share-party.service";
import { TenantIsolationService } from "#node/services/tenant-isolation.service";
import { fakeTenantId } from "#testing/functions/fake-tenant-id.function";
import { tenantActor } from "#testing/functions/tenant-actor.function";
import { tenantIsolationOptions } from "#testing/functions/tenant-isolation-options.function";

registerModelPartners([[SharePartyService, ShareParty]]);

const postgres = usePostgres({
  entities: [...TENANCY_ENTITIES],
  migrations: [
    compileMigration(CreateSharePartiesMigration, {
      schema: "tenancy",
      createsSchema: true,
      macros: [BelongsToTenantMacro],
    }),
  ],
});

/** The role the service connects as: no superuser, no `BYPASSRLS`, not the tables' owner. */
const { role: ROLE } = tenantIsolationOptions();

const NOW = new Date("2026-12-06T10:00:00.000Z");

/** A clock stopped at `NOW`. */
class FixedClockDriver extends Driver(Clock) {
  /** Always `NOW`. */
  now(): Date {
    return new Date(NOW);
  }
}

/** Transfer rules that allow every release; no release runs here. */
class AllowAllTransfersDriver extends Driver(TransferCheck) {
  /** Always allowed. */
  async mayRelease(): Promise<boolean> {
    return true;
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

/** The driver over the real table. */
const store = () =>
  new PostgresTenantSharesDriver(
    new SharePartyService(),
    new TenantIsolationService(postgres.database),
  );

/** The share rules over the real table. */
const shares = () =>
  new TenantShareService(store(), new AllowAllTransfersDriver(), new FixedClockDriver());

/** A fresh share id. */
const shareId = (): PublicId<"shr"> => fakeTenantId().replace("scp_", "shr_") as PublicId<"shr">;

/** A proposal from `proposer` to `receiver`. */
const proposal = (proposer: PublicId<"scp">, receiver: PublicId<"scp">): ShareProposal => ({
  id: shareId(),
  proposer,
  receiver,
  source: { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m1" as PublicId },
  items: { document: { onRevoke: RevokedCopy.Keep, receiverWritable: false } },
  crossRegion: false,
});

/** Each copy of share `id`, as its holder and status, read as the container's user. */
async function copiesOf(id: PublicId<"shr">): Promise<readonly [string, string][]> {
  const rows = (await postgres.database
    .em()
    .execute(
      'select tenant_id, status from "tenancy"."share_parties" where share_id = ? order by tenant_id',
      [id],
    )) as { tenant_id: string; status: string }[];
  return rows.map((row) => [row.tenant_id, row.status]);
}

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe("tenant shares isolation on Postgres", { timeout: 60_000 }, () => {
  it("gives the proposer and the receiver one copy each, and an outsider none", async () => {
    const [firm, client, outsider] = [fakeTenantId(), fakeTenantId(), fakeTenantId()];
    const share = await within(firm, () => shares().propose(proposal(firm, client)));
    expect(new Map(await copiesOf(share.id))).toEqual(
      new Map([
        [firm, ShareStatus.Proposed],
        [client, ShareStatus.Proposed],
      ]),
    );
    expect((await within(firm, () => store().list(firm))).map((seen) => seen.id)).toEqual([
      share.id,
    ]);
    expect((await within(client, () => store().get(share.id)))?.proposer).toBe(firm);
    expect(await within(outsider, () => store().list(outsider))).toEqual([]);
    expect(await within(outsider, () => store().get(share.id))).toBeUndefined();
  });

  it("changes both copies when the receiver accepts", async () => {
    const [firm, client] = [fakeTenantId(), fakeTenantId()];
    const share = await within(firm, () => shares().propose(proposal(firm, client)));
    const target = { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m2" as PublicId };
    await within(client, () => shares().accept(share.id, client, target));
    const seenByFirm = await within(firm, () => store().get(share.id));
    expect([seenByFirm?.status, seenByFirm?.target]).toEqual([ShareStatus.Active, target]);
    expect((await copiesOf(share.id)).map(([, status]) => status)).toEqual([
      ShareStatus.Active,
      ShareStatus.Active,
    ]);
  });

  it("refuses an outsider's accept, revoke and list, changing nothing", async () => {
    const [firm, client, outsider] = [fakeTenantId(), fakeTenantId(), fakeTenantId()];
    const share = await within(firm, () => shares().propose(proposal(firm, client)));
    const accepted = await refusalOf(
      within(outsider, () =>
        shares().accept(share.id, outsider, { kind: "x", id: "x_1" as PublicId }),
      ),
    );
    expect(isRefusal(accepted, ShareTransitionInvalidError)).toBe(true);
    const forged = await refusalOf(
      within(outsider, () => store().save({ ...share, status: ShareStatus.Revoked })),
    );
    expect(isRefusal(forged, TenantScopeMismatchError)).toBe(true);
    const listed = await refusalOf(within(outsider, () => store().list(firm)));
    expect(isRefusal(listed, TenantScopeMismatchError)).toBe(true);
    expect((await copiesOf(share.id)).map(([, status]) => status)).toEqual([
      ShareStatus.Proposed,
      ShareStatus.Proposed,
    ]);
  });

  it("refuses a receiver creating a share in the proposer's name, keeping nothing", async () => {
    const [firm, client] = [fakeTenantId(), fakeTenantId()];
    const forged = proposal(firm, client);
    const refused = await refusalOf(within(client, () => shares().propose(forged)));
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(await copiesOf(forged.id)).toEqual([]);
  });

  it("refuses the proposer accepting in the receiver's copy, changing nothing", async () => {
    const [firm, client] = [fakeTenantId(), fakeTenantId()];
    const share = await within(firm, () => shares().propose(proposal(firm, client)));
    const target = { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m4" as PublicId };
    const viaRules = await refusalOf(within(firm, () => shares().accept(share.id, client, target)));
    expect(isRefusal(viaRules, ShareTransitionInvalidError)).toBe(true);
    const viaStore = await refusalOf(
      within(firm, () => store().save({ ...share, status: ShareStatus.Active, target })),
    );
    expect(isRefusal(viaStore, ShareTransitionInvalidError)).toBe(true);
    expect((await copiesOf(share.id)).map(([, status]) => status)).toEqual([
      ShareStatus.Proposed,
      ShareStatus.Proposed,
    ]);
    expect((await within(client, () => store().get(share.id)))?.target).toBeUndefined();
  });

  it("refuses a copy written for another tenant by the policy, and one kept by a non-party by the check", async () => {
    const [firm, client, outsider] = [fakeTenantId(), fakeTenantId(), fakeTenantId()];
    const insert = (holder: PublicId<"scp">) =>
      postgres.database
        .em()
        .execute(
          'insert into "tenancy"."share_parties" (id, tenant_id, share_id, proposer, receiver, source, items, cross_region, status, proposed_at, changed_at, created_at, updated_at) values (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, false, ?, now(), now(), now(), now())',
          [
            `tsr_01j9z3k4m5n6p7q8r9s0t1v2x${holder === firm ? "1" : "2"}`,
            holder,
            shareId(),
            firm,
            client,
            '{"kind":"x","id":"x_1"}',
            "{}",
            "proposed",
          ],
        );
    await expect(within(outsider, () => insert(firm))).rejects.toThrow(/row-level security/i);
    await expect(within(outsider, () => insert(outsider))).rejects.toThrow(
      /ck_share_parties_party/,
    );
  });

  it("reads no row without a tenant, and the driver refuses to run without one", async () => {
    const [firm, client] = [fakeTenantId(), fakeTenantId()];
    const share = await within(firm, () => shares().propose(proposal(firm, client)));
    expect(await withoutTenant('select count(*)::int as n from "tenancy"."share_parties"')).toEqual(
      [{ n: 0 }],
    );
    expect(isRefusal(await refusalOf(store().get(share.id)), TenantRequiredError)).toBe(true);
    expect(isRefusal(await refusalOf(store().save(share)), TenantRequiredError)).toBe(true);
  });

  it("never changes the terms fixed at proposal", async () => {
    const [firm, client] = [fakeTenantId(), fakeTenantId()];
    const share = await within(firm, () => shares().propose(proposal(firm, client)));
    const widened = await refusalOf(
      within(firm, () =>
        store().save({
          ...share,
          items: {
            ...share.items,
            invoice: { onRevoke: RevokedCopy.Delete, receiverWritable: true },
          },
        }),
      ),
    );
    expect(isRefusal(widened, ShareTransitionInvalidError)).toBe(true);
    expect(Object.keys((await within(client, () => store().get(share.id)))?.items ?? {})).toEqual([
      "document",
    ]);
  });

  it("keeps both copies alike under a concurrent accept and revoke", async () => {
    const [firm, client] = [fakeTenantId(), fakeTenantId()];
    const share = await within(firm, () => shares().propose(proposal(firm, client)));
    const target = { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m3" as PublicId };
    await Promise.allSettled([
      within(client, () => shares().accept(share.id, client, target)),
      within(firm, () => shares().revoke(share.id, firm)),
    ]);
    const statuses = (await copiesOf(share.id)).map(([, status]) => status);
    expect(statuses).toHaveLength(2);
    expect(statuses[0]).toBe(statuses[1]);
  });
});
