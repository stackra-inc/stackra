/**
 * Stackra file contract:
 * Purpose: integration tests of `PostgresMeterTotalsDriver` on real Postgres, including the tenant isolation test:
 *          usage rolls up per UTC day and answers a month window for count, sum, max, last and unique meters; a
 *          meter counted under two kinds on one day is refused; a redelivered event counts once; one tenant's totals are invisible to another tenant and to a session in no
 *          tenant, and a platform call's totals never reach a tenant's answer; an unwrapped read (no `app.tenant_id`)
 *          sees no tenant's rows.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers; the compiled 0001 migration creates the tables.
 *           Each case runs in a transaction that sets `app.tenant_id`, as a scoped session would, as an application
 *           role without BYPASSRLS, so the forced policies are what is tested, not only the driver's own filter.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0216 (as amended 2026-12-07); ADR 0239 (2026-11-07 amendment, gap C);
 *                     STA-3542.
 */
import { MeterKind, type PublicId } from "@stackra/contracts";
import { compileMigration } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { describe, expect, it } from "@stackra/testing";

import { CreateMeterTotalsMigration } from "#node/database/migrations/0001-create-meter-totals.migration";
import { PostgresMeterTotalsDriver } from "#node/drivers/postgres-meter-totals.driver";
import type { MeterUsage } from "#node/types/meter-usage.type";

const postgres = usePostgres({
  entities: [],
  migrations: [
    compileMigration(CreateMeterTotalsMigration, { schema: "entitlements", createsSchema: true }),
    {
      after: [],
      steps: [
        {
          transactional: true,
          inverse: false,
          // an application role without BYPASSRLS, so the forced policies decide what each session sees
          sql: [
            "create role meter_app nologin nobypassrls",
            "grant usage on schema entitlements to meter_app",
            "grant select, insert, update on all tables in schema entitlements to meter_app",
          ],
        },
      ],
    },
  ],
});

/** Tenant A's tenant id. */
const ACME = "ten_acme";

/** Tenant B's tenant id. */
const GLOBEX = "ten_globex";

/** The scope the calls are metered in. */
const SCOPE = "scp_01j9z3k4m5n6p7q8r9s0t1v2w1" as PublicId;

/** December 2026. */
const FROM = new Date("2026-12-01T00:00:00.000Z");

/** Its exclusive end. */
const TO = new Date("2027-01-01T00:00:00.000Z");

/** Runs `work` as the application role in a transaction whose `app.tenant_id` is `owner` (none when undefined). */
function inOwner<T>(
  owner: string | undefined,
  work: (totals: PostgresMeterTotalsDriver) => Promise<T>,
): Promise<T> {
  const { database } = postgres;
  return database.transaction(async () => {
    const sql = database.em() as unknown as {
      execute: (statement: string, params: readonly unknown[]) => Promise<unknown>;
    };
    if (owner !== undefined)
      await sql.execute("select set_config('app.tenant_id', ?, true)", [owner]);
    await sql.execute("set local role meter_app", []);
    return work(new PostgresMeterTotalsDriver(database));
  });
}

/** Records each usage in `owner`, one transaction per call as the listener runs. */
async function recordAll(
  owner: string | undefined,
  usages: readonly MeterUsage[],
): Promise<boolean[]> {
  const counted: boolean[] = [];
  for (const call of usages) counted.push(await inOwner(owner, (totals) => totals.record(call)));
  return counted;
}

/** One call's usage of `meter` in `SCOPE`. */
function usage(
  eventId: string,
  meter: string,
  kind: MeterKind,
  value: number,
  at: string,
  subject?: string,
): MeterUsage {
  return {
    eventId,
    meter,
    kind,
    value,
    scopeId: SCOPE,
    occurredAt: new Date(at),
    ...(subject === undefined ? {} : { subject }),
  };
}

describe(PostgresMeterTotalsDriver, () => {
  it("rolls each kind up by day and answers the month", async () => {
    await recordAll(ACME, [
      usage("evt_c1", "messages.sent", MeterKind.Count, 1, "2026-12-01T08:00:00Z"),
      usage("evt_c2", "messages.sent", MeterKind.Count, 1, "2026-12-01T09:00:00Z"),
      usage("evt_c3", "messages.sent", MeterKind.Count, 1, "2026-12-15T09:00:00Z"),
      usage("evt_s1", "ai.tokens", MeterKind.Sum, 900, "2026-12-02T08:00:00Z"),
      usage("evt_s2", "ai.tokens", MeterKind.Sum, 350.5, "2026-12-20T08:00:00Z"),
      usage("evt_s3", "ai.tokens", MeterKind.Sum, 999, "2026-11-30T23:59:59Z"),
      usage("evt_m1", "storage.peak", MeterKind.Max, 7, "2026-12-03T08:00:00Z"),
      usage("evt_m2", "storage.peak", MeterKind.Max, 4, "2026-12-04T08:00:00Z"),
      usage("evt_l1", "seats.live", MeterKind.Last, 9, "2026-12-05T10:00:00Z"),
      usage("evt_l2", "seats.live", MeterKind.Last, 3, "2026-12-06T10:00:00Z"),
      usage("evt_l3", "seats.live", MeterKind.Last, 5, "2026-12-06T09:00:00Z"),
      usage("evt_u1", "users.active", MeterKind.Unique, 1, "2026-12-01T08:00:00Z", "usr_1"),
      usage("evt_u2", "users.active", MeterKind.Unique, 1, "2026-12-02T08:00:00Z", "usr_1"),
      usage("evt_u3", "users.active", MeterKind.Unique, 1, "2026-12-02T09:00:00Z", "usr_2"),
    ]);

    await inOwner(ACME, async (totals) => {
      await expect(totals.total("messages.sent", SCOPE, FROM, TO)).resolves.toBe(3);
      await expect(totals.total("ai.tokens", SCOPE, FROM, TO)).resolves.toBe(1250.5);
      await expect(totals.total("storage.peak", SCOPE, FROM, TO)).resolves.toBe(7);
      await expect(totals.total("seats.live", SCOPE, FROM, TO)).resolves.toBe(3);
      await expect(totals.total("users.active", SCOPE, FROM, TO)).resolves.toBe(2);
      await expect(totals.total("nothing.yet", SCOPE, FROM, TO)).resolves.toBe(0);
    });
  });

  it("counts a redelivered event once", async () => {
    const counted = await recordAll(ACME, [
      usage("evt_r1", "api.calls", MeterKind.Count, 1, "2026-12-07T08:00:00Z"),
      usage("evt_r1", "api.calls", MeterKind.Count, 1, "2026-12-07T08:00:00Z"),
    ]);
    expect(counted).toEqual([true, false]);
    await expect(
      inOwner(ACME, (totals) => totals.total("api.calls", SCOPE, FROM, TO)),
    ).resolves.toBe(1);
  });

  it("refuses a meter counted under two kinds on one day", async () => {
    await recordAll(ACME, [
      usage("evt_k1", "files.size", MeterKind.Sum, 5, "2026-12-08T08:00:00Z"),
      usage("evt_k2", "files.size", MeterKind.Max, 3, "2026-12-08T09:00:00Z"),
    ]);
    await expect(
      inOwner(ACME, (totals) => totals.total("files.size", SCOPE, FROM, TO)),
    ).rejects.toThrow(/two kinds on one day/);
  });

  it("keeps each tenant's totals to itself (the isolation test)", async () => {
    await recordAll(ACME, [
      usage("evt_i1", "exports.run", MeterKind.Count, 1, "2026-12-07T08:00:00Z"),
    ]);
    await recordAll(GLOBEX, [
      usage("evt_i2", "exports.run", MeterKind.Count, 1, "2026-12-07T08:00:00Z"),
      usage("evt_i3", "exports.run", MeterKind.Count, 1, "2026-12-07T09:00:00Z"),
    ]);
    // a platform call's usage, in no tenant: never part of a tenant's total
    await recordAll(undefined, [
      usage("evt_i4", "exports.run", MeterKind.Count, 10, "2026-12-07T08:00:00Z"),
    ]);

    await expect(inOwner(ACME, (t) => t.total("exports.run", SCOPE, FROM, TO))).resolves.toBe(1);
    await expect(inOwner(GLOBEX, (t) => t.total("exports.run", SCOPE, FROM, TO))).resolves.toBe(2);
    await expect(inOwner(undefined, (t) => t.total("exports.run", SCOPE, FROM, TO))).resolves.toBe(
      10,
    );
  });

  it("shows an unwrapped read no tenant's rows", async () => {
    await recordAll(ACME, [
      usage("evt_w1", "reports.run", MeterKind.Count, 1, "2026-12-07T08:00:00Z"),
    ]);
    const rows = await inOwner(undefined, async () => {
      const sql = postgres.database.em() as unknown as {
        execute: (statement: string, params: readonly unknown[]) => Promise<unknown>;
      };
      return (await sql.execute(
        "select tenant_id from entitlements.meter_totals where meter = ? and tenant_id is not null",
        ["reports.run"],
      )) as readonly unknown[];
    });
    expect(rows).toEqual([]);
  });
});
