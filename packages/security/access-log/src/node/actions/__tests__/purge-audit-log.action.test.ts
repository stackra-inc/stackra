/**
 * Stackra file contract:
 * Purpose: unit tests of `PurgeAuditLogAction` (STA-3977 F6): a system-only job on a nightly per-tenant cron after the
 *          access-log purge, which deletes the write audit entries older than `auditRetentionDays` (seven years by
 *          default) through the database's purge function, and reports how many.
 * Boundary: test only; the action is called directly with a recording database and a fake action context whose clock
 *           is fixed, so the cutoff is exact.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0212 (decision 6, amendment of 2026-12-09); ADR 0305 (rule 28);
 *                     STA-1579; STA-3977.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { buildConfig } from "@stackra/config";
import { kindOf } from "@stackra/container";
import { ActorKind } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { AccessLogConfig } from "#config/access-log.config";
import { PurgeAuditLogAction } from "#node/actions/purge-audit-log.action";
import { PurgeAuditLogInput } from "#node/schemas/purge-audit-log-input.schema";
import { PurgeAuditLogOutput } from "#node/schemas/purge-audit-log-output.schema";

/**
 * Guards the audit retention: deleting too early destroys SOC 2 evidence, never deleting keeps personal data forever.
 */
describe("PurgeAuditLogAction", () => {
  it("is a system-only job, unique per tenant, on a nightly per-tenant cron after the access-log purge", () => {
    const options = kindOf(PurgeAuditLogAction)?.options;
    expect(options?.["key"]).toBe("audit_log_entry.purge");
    expect(options?.["actors"]).toEqual([ActorKind.System]);
    expect(options?.["job"]).toEqual({
      unique: true,
      timeout: "5m",
      cron: { schedule: "45 3 * * *", perScope: true },
    });
  });

  it("deletes through the purge function only the entries older than the retention, seven years by default", async () => {
    const execute = vi.fn(async (_sql: string, _params: readonly unknown[]) => [{ deleted: "0" }]);
    const database = { em: () => ({ execute }) } as unknown as Database;
    const now = new Date("2026-12-09T00:00:00Z");
    const context = fakeActionContext({ now: () => new Date(now) });

    const output = await new PurgeAuditLogAction(database, buildConfig(AccessLogConfig)).handle(
      PurgeAuditLogInput.create({}),
      context,
    );
    expect(output).toBeInstanceOf(PurgeAuditLogOutput);
    expect(output.deleted).toBe(0);
    expect(execute).toHaveBeenCalledWith(
      'select "access_log"."purge_audit_log_entries"(?) as deleted',
      [new Date("2019-12-11T00:00:00Z")],
    );

    await new PurgeAuditLogAction(
      database,
      buildConfig(AccessLogConfig, { values: { auditRetentionDays: 365 } }),
    ).handle(PurgeAuditLogInput.create({}), context);
    expect(execute).toHaveBeenLastCalledWith(expect.any(String), [
      new Date("2025-12-09T00:00:00Z"),
    ]);
  });
});
