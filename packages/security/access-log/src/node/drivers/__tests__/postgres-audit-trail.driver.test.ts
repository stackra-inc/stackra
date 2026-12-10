/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresAuditTrailDriver`: each entry is inserted under the call's tenant as the next
 *          verifiable link after the head; a lost race retries from a fresh savepoint; five lost races and any other
 *          failure propagate; an agent with no tenant of its own is written in its
 *          human's tenant; a branch user's entry is written in the call's tree tenant (`call.scopeId`); an entry in no
 *          tenant (a platform agent too) joins the platform chain under `PLATFORM_AUDIT_SCOPE_ID`, never dropped
 *          (STA-3958); a write that gives up is logged as `audit_write_failed` before its error propagates.
 * Boundary: test only; the table stand-in refuses `findOne` with an empty where as MikroORM does, so the head is read
 *           with `find` and a limit of one, the query a real repository accepts; the table, tenant isolation and the
 *           logger are in-memory stand-ins of the calls the driver makes, so no Postgres runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0212 (decision 3, as amended 9 Dec 2026 by STA-3958); ADR 0465
 *                     (decision 4); ADR 0239.
 */
import { AUDIT_WRITE_FAILED } from "@stackra/actions";
import { AuditTrail } from "@stackra/actions/contracts";
import type { AuditEntry } from "@stackra/actions/contracts";
import { ActorKind, ApiArea, Realm } from "@stackra/contracts";
import type { Actor, Logger } from "@stackra/contracts";
import { UniqueViolation } from "@stackra/database";
import type { Database, Repository } from "@stackra/database";
import { TenantIsolationService } from "@stackra/tenancy/node";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import type { AuditLink } from "#contracts/types/audit-link.type";
import { PLATFORM_AUDIT_SCOPE_ID } from "#core/constants/platform-audit-scope-id.constant";
import { findAuditChainBreak } from "#core/functions/find-audit-chain-break.function";
import { PostgresAuditTrailDriver } from "#node/drivers/postgres-audit-trail.driver";
import type { AuditLogEntry } from "#node/models/audit-log-entry.model";

const ACTOR: Actor = { kind: ActorKind.Service, id: "svc_commerce", scopeId: "scp_acme" };

/** The entry of call `callId` by `actor`. */
const entryOf = (callId: string, actor: Actor = ACTOR): AuditEntry => ({
  call: {
    callId,
    type: class {},
    kind: "action",
    key: "orders.order.create@1",
    actor,
    area: ApiArea.App,
  },
  at: new Date("2026-10-28T09:00:00Z"),
  outcome: "ok",
  fields: {},
});

/** The driver over an in-memory chain whose first `conflicts` inserts lose a race, or fail with `failure`. */
function driverWith(options: { readonly conflicts?: number; readonly failure?: Error } = {}) {
  const rows: AuditLink[] = [];
  let conflicts = options.conflicts ?? 0;
  const entries = {
    // the ORM refuses `findOne` with an empty where (MikroORM's validateEmptyWhere), so the fake does too
    findOne: vi.fn(async (where: object) => {
      if (Object.keys(where).length === 0)
        throw new Error("You cannot call 'EntityManager.findOne()' with empty 'where' parameter");
      return rows.at(-1) ?? null;
    }),
    find: vi.fn(
      async (_where: object, query: { readonly orderBy?: object; readonly limit?: number } = {}) =>
        rows.toReversed().slice(0, query.limit ?? rows.length),
    ),
    insert: vi.fn(async (data: AuditLink) => {
      if (options.failure !== undefined) throw options.failure;
      if (conflicts > 0) {
        conflicts -= 1;
        throw new UniqueViolation(new Error("duplicate key value violates unique constraint"));
      }
      rows.push(data);
      return data;
    }),
  };
  const tenancy = {
    withTenant: vi.fn(async (_actor: Actor, work: () => Promise<unknown>) => work()),
  };
  const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const driver = new PostgresAuditTrailDriver(
    entries as unknown as Repository<AuditLogEntry>,
    tenancy as unknown as TenantIsolationService,
    logger as unknown as Logger,
  );
  return { driver, rows, entries, tenancy, logger };
}

describe("PostgresAuditTrailDriver", () => {
  it("is an AuditTrail", () => {
    expect(driverWith().driver).toBeInstanceOf(AuditTrail);
  });

  it("writes the next link under the call's tenant", async () => {
    const { driver, rows, tenancy } = driverWith();
    await driver.record(entryOf("call_1"));
    await driver.record(entryOf("call_2"));
    expect(tenancy.withTenant).toHaveBeenCalledWith(ACTOR, expect.any(Function));
    expect(rows.map((row) => [row.sequence, row.callId])).toEqual([
      [1, "call_1"],
      [2, "call_2"],
    ]);
    await expect(findAuditChainBreak(rows)).resolves.toBeUndefined();
  });

  it("writes an agent with no tenant of its own in its human's tenant, and a platform agent on the platform chain", async () => {
    const scopeA = "scp_01j9z3k4m5n6p7q8r9s0t1v2wa";
    const human: Actor = { kind: ActorKind.User, id: "usr_1", realm: Realm.Staff };
    const background: Actor = {
      kind: ActorKind.Agent,
      id: "agt_1",
      onBehalfOf: { ...human, scopeId: scopeA },
    };
    // the real tenant service over a recording database, so the tenant it sets is the one the row is written under
    const execute = vi.fn(async () => []);
    const database = {
      em: () => ({ execute, flush: async () => undefined, isInTransaction: () => false }),
      transaction: async (work: () => Promise<unknown>) => work(),
    } as unknown as Database;
    const { rows, entries, logger } = driverWith();
    const driver = new PostgresAuditTrailDriver(
      entries as unknown as Repository<AuditLogEntry>,
      new TenantIsolationService(database),
      logger as unknown as Logger,
    );
    await driver.record(entryOf("call_1", background));
    expect(rows.map((row) => row.callId)).toEqual(["call_1"]);
    expect(execute).toHaveBeenCalledWith("select set_config(?, ?, true)", [
      "app.tenant_id",
      scopeA,
    ]);

    await driver.record(
      entryOf("call_2", { kind: ActorKind.Agent, id: "agt_1", onBehalfOf: human }),
    );
    expect(rows.map((row) => row.callId)).toEqual(["call_1", "call_2"]);
    expect(execute).toHaveBeenCalledWith("select set_config(?, ?, true)", [
      "app.tenant_id",
      PLATFORM_AUDIT_SCOPE_ID,
    ]);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("writes a branch user's entry in the tenant the pipeline ran as, not the branch", async () => {
    const { driver, tenancy } = driverWith();
    const branchUser: Actor = {
      kind: ActorKind.User,
      id: "usr_1",
      realm: Realm.Customer,
      scopeId: "scp_riyadh",
    };
    const entry = entryOf("call_1", branchUser);
    await driver.record({
      ...entry,
      call: { ...entry.call, scopeId: "scp_acme", branchScopeId: "scp_riyadh" },
    });
    expect(tenancy.withTenant).toHaveBeenCalledWith(
      { ...branchUser, scopeId: "scp_acme" },
      expect.any(Function),
    );
  });

  it("retries from a fresh savepoint after a lost race", async () => {
    const { driver, rows, entries, tenancy } = driverWith({ conflicts: 1 });
    await driver.record(entryOf("call_1"));
    expect(tenancy.withTenant).toHaveBeenCalledTimes(2);
    expect(entries.find).toHaveBeenCalledTimes(2);
    // the head is the newest row of the chain: a changed sort or a dropped limit would link after a stale row
    expect(entries.find).toHaveBeenCalledWith({}, { orderBy: { sequence: "desc" }, limit: 1 });
    expect(rows).toHaveLength(1);
  });

  it("lets the fifth lost race and any other failure through", async () => {
    const racing = driverWith({ conflicts: 5 });
    await expect(racing.driver.record(entryOf("call_1"))).rejects.toBeInstanceOf(UniqueViolation);
    expect(racing.entries.insert).toHaveBeenCalledTimes(5);

    const failure = new Error("connection reset");
    const failing = driverWith({ failure });
    await expect(failing.driver.record(entryOf("call_1"))).rejects.toBe(failure);
    expect(failing.entries.insert).toHaveBeenCalledTimes(1);
    expect(failing.logger.error).toHaveBeenCalledWith(AUDIT_WRITE_FAILED, {
      callId: "call_1",
      key: "orders.order.create@1",
      attempts: 1,
      error: "Error",
    });
  });

  it("files an entry in no tenant on the platform chain, never dropping it (STA-3958)", async () => {
    const { driver, rows, tenancy, logger } = driverWith();
    const system: Actor = { kind: ActorKind.System, id: "sys_1" };
    await driver.record(entryOf("call_1", system));
    expect(rows.map((row) => row.callId)).toEqual(["call_1"]);
    expect(tenancy.withTenant).toHaveBeenCalledWith(
      { ...system, scopeId: PLATFORM_AUDIT_SCOPE_ID },
      expect.any(Function),
    );
    expect(logger.warn).not.toHaveBeenCalled();
  });
});
