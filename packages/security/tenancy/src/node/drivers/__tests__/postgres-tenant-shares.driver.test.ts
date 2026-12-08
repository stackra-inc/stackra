/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresTenantSharesDriver`: it is the `TenantShares` driver; every method refuses outside a
 *          tenant's call (`tenant_required`); a save by a tenant that is not a party, a new share saved by its
 *          receiver and a list of another tenant are refused (`tenant_scope_mismatch`), and a share naming one tenant
 *          twice is refused (`share_transition_invalid`), each before anything is locked or written; a move the
 *          tenant may not make from the locked copy (the proposer accepting, a revoke in the other party's name, a
 *          move the stored state no longer allows) is refused (`share_transition_invalid`) before writing; a save
 *          locks the proposer's copy, then the receiver's, then writes both, each in its own party's isolation
 *          entered as the store's system principal; get and list read the running tenant's copies.
 * Boundary: test only; the service and the isolation are recording fakes (the isolation enters `ACTIVE_TENANT` as
 *           `withTenant` does), so no database runs. Row security and the two copies are proven in
 *           `tenant-shares-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 3 and 6, second slice); ADR 0343 (decision 1).
 */
import { ActorKind, type Actor, type PublicId } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RevokedCopy } from "#core/enums/revoked-copy.enum";
import { ShareStatus } from "#core/enums/share-status.enum";
import { ShareTransitionInvalidError } from "#core/errors/share-transition-invalid.error";
import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { TenantScopeMismatchError } from "#core/errors/tenant-scope-mismatch.error";
import { TenantShares } from "#core/ports/tenant-shares.port";
import type { TenantShare } from "#core/types/tenant-share.type";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import { PostgresTenantSharesDriver } from "#node/drivers/postgres-tenant-shares.driver";
import type { SharePartyService } from "#node/services/share-party.service";
import type { TenantIsolationService } from "#node/services/tenant-isolation.service";

const FIRM = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const CLIENT = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1" as PublicId<"scp">;
const OUTSIDER = "scp_01j9z3k4m5n6p7q8r9s0t1v2c1" as PublicId<"scp">;

const SHARE: TenantShare = Object.freeze({
  id: "shr_01j9z3k4m5n6p7q8r9s0t1v2s1" as PublicId<"shr">,
  proposer: FIRM,
  receiver: CLIENT,
  source: { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m1" as PublicId },
  items: { document: { onRevoke: RevokedCopy.Keep, receiverWritable: false } },
  crossRegion: false,
  status: ShareStatus.Proposed,
  proposedAt: new Date("2026-12-06T10:00:00.000Z"),
  changedAt: new Date("2026-12-06T10:00:00.000Z"),
});

/** The driver over recording fakes; `stored` is the running tenant's copy, when it has one. */
function setUp(stored?: TenantShare) {
  const steps: string[] = [];
  const parties = {
    lockCopy: vi.fn(async () => {
      steps.push(`lock ${ACTIVE_TENANT.getStore()}`);
    }),
    copyOf: vi.fn(async () => stored),
    listCopies: vi.fn(async () => [SHARE]),
    put: vi.fn(async () => {
      steps.push(`put ${ACTIVE_TENANT.getStore()}`);
    }),
  };
  const actors: Actor[] = [];
  const isolation = {
    withTenant: vi.fn(<T>(actor: Actor, work: () => Promise<T>) => {
      actors.push(actor);
      return ACTIVE_TENANT.run(actor.scopeId as PublicId<"scp">, work);
    }),
  };
  const driver = new PostgresTenantSharesDriver(
    parties as unknown as SharePartyService,
    isolation as unknown as TenantIsolationService,
  );
  return { parties, isolation, actors, steps, driver };
}

/** Runs `work` as `tenant`'s call. */
const as = <T>(tenant: PublicId<"scp">, work: () => Promise<T>): Promise<T> =>
  ACTIVE_TENANT.run(tenant, work);

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe(PostgresTenantSharesDriver, () => {
  it("is a TenantShares driver", () => {
    expect(setUp().driver).toBeInstanceOf(TenantShares);
  });

  it("refuses every method outside a tenant's call, touching nothing", async () => {
    const { parties, isolation, driver } = setUp();
    for (const call of [
      () => driver.save(SHARE),
      () => driver.get(SHARE.id),
      () => driver.list(FIRM),
    ])
      expect(isRefusal(await refusalOf(call()), TenantRequiredError)).toBe(true);
    for (const fake of [...Object.values(parties), isolation.withTenant])
      expect(fake).not.toHaveBeenCalled();
  });

  it("creates a share from its proposer: locks the proposer's copy, then the receiver's, then writes both", async () => {
    const { steps, actors, driver } = setUp();
    await as(FIRM, () => driver.save(SHARE));
    expect(steps).toEqual([`lock ${FIRM}`, `lock ${CLIENT}`, `put ${FIRM}`, `put ${CLIENT}`]);
    expect(actors.every((actor) => actor.kind === ActorKind.System)).toBe(true);
    expect(new Set(actors.map((actor) => actor.id))).toEqual(new Set(["sys_tenant_shares"]));
  });

  it("lets the receiver change a share it holds a copy of, in the same order", async () => {
    const { steps, driver } = setUp(SHARE);
    await as(CLIENT, () => driver.save({ ...SHARE, status: ShareStatus.Declined }));
    expect(steps).toEqual([`lock ${FIRM}`, `lock ${CLIENT}`, `put ${FIRM}`, `put ${CLIENT}`]);
  });

  it("refuses a new share saved by its receiver, after locking and before writing", async () => {
    const { parties, driver } = setUp();
    const refused = await refusalOf(as(CLIENT, () => driver.save(SHARE)));
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(parties.put).not.toHaveBeenCalled();
  });

  it("refuses a save by a tenant that is not a party, touching nothing", async () => {
    const { parties, isolation, driver } = setUp();
    const refused = await refusalOf(as(OUTSIDER, () => driver.save(SHARE)));
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(isolation.withTenant).not.toHaveBeenCalled();
    expect(parties.put).not.toHaveBeenCalled();
  });

  it("refuses the other party's moves and stale ones, after locking and before writing", async () => {
    const target = { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m2" as PublicId };
    const accepted: TenantShare = { ...SHARE, status: ShareStatus.Active, target };
    const revoked: TenantShare = { ...SHARE, status: ShareStatus.Revoked, revokedBy: FIRM };
    const moves: readonly (readonly [PublicId<"scp">, TenantShare, TenantShare])[] = [
      [FIRM, SHARE, accepted],
      [FIRM, SHARE, { ...SHARE, status: ShareStatus.Declined }],
      [FIRM, SHARE, { ...SHARE, status: ShareStatus.Revoked, revokedBy: CLIENT }],
      [CLIENT, revoked, accepted],
      [FIRM, accepted, { ...accepted, target: { ...target, id: "mtr_other" as PublicId } }],
    ];
    for (const [tenant, stored, next] of moves) {
      const { parties, steps, driver } = setUp(stored);
      const refused = await refusalOf(as(tenant, () => driver.save(next)));
      expect(isRefusal(refused, ShareTransitionInvalidError)).toBe(true);
      expect(steps).toEqual([`lock ${FIRM}`, `lock ${CLIENT}`]);
      expect(parties.put).not.toHaveBeenCalled();
    }
  });

  it("refuses a new share that is not a bare proposal", async () => {
    const { parties, driver } = setUp();
    const refused = await refusalOf(
      as(FIRM, () => driver.save({ ...SHARE, status: ShareStatus.Active })),
    );
    expect(isRefusal(refused, ShareTransitionInvalidError)).toBe(true);
    expect(parties.put).not.toHaveBeenCalled();
  });

  it("refuses a share that names one tenant twice", async () => {
    const { isolation, driver } = setUp();
    const refused = await refusalOf(as(FIRM, () => driver.save({ ...SHARE, receiver: FIRM })));
    expect(isRefusal(refused, ShareTransitionInvalidError)).toBe(true);
    expect(isolation.withTenant).not.toHaveBeenCalled();
  });

  it("reads the running tenant's copy and lists its own copies only", async () => {
    const { parties, driver } = setUp(SHARE);
    await expect(as(CLIENT, () => driver.get(SHARE.id))).resolves.toBe(SHARE);
    await expect(as(CLIENT, () => driver.list(CLIENT))).resolves.toEqual([SHARE]);
    expect(parties.copyOf).toHaveBeenCalledWith(SHARE.id);
  });

  it("refuses a list of another tenant's shares", async () => {
    const { parties, driver } = setUp();
    const refused = await refusalOf(as(CLIENT, () => driver.list(FIRM)));
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(parties.listCopies).not.toHaveBeenCalled();
  });
});
