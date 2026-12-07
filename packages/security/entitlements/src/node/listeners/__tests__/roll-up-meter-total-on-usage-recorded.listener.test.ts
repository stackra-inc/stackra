/**
 * Stackra file contract:
 * Purpose: unit tests of `RollUpMeterTotalOnUsageRecordedListener`: with the `postgres` driver bound it records the
 *          event's meter, kind, value, subject and scope under the delivery's event id and time, and audits the meter
 *          once counted; with another `MeterTotals` driver, or none, it records nothing.
 * Boundary: test only; a stand-in container and a recording subclass of the Postgres driver, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0216 (as amended 2026-12-07); ADR 0078 (decision 4); STA-3542.
 */
import { UsageRecorded } from "@stackra/actions";
import { type Container, Driver } from "@stackra/container";
import { MeterKind, type PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import type { ListenerContext } from "@stackra/events";
import { describe, expect, it } from "@stackra/testing";

import { MeterTotals } from "#contracts/ports/meter-totals.port";
import { PostgresMeterTotalsDriver } from "#node/drivers/postgres-meter-totals.driver";
import { RollUpMeterTotalOnUsageRecordedListener } from "#node/listeners/roll-up-meter-total-on-usage-recorded.listener";
import type { MeterUsage } from "#node/types/meter-usage.type";

/** The event's scope. */
const ACME = "scp_01j9z3k4m5n6p7q8r9s0t1v2w1";

/** The Postgres driver with its writes recorded instead of run. */
class RecordingPostgresMeterTotalsDriver extends PostgresMeterTotalsDriver {
  /** Usage recorded, oldest first. */
  readonly recorded: MeterUsage[] = [];

  constructor() {
    super({} as Database);
  }

  /** Records the usage and reports it counted. */
  override async record(usage: MeterUsage): Promise<boolean> {
    this.recorded.push(usage);
    return true;
  }
}

/** Another driver, as the usage service's would be. */
class OtherMeterTotalsDriver extends Driver(MeterTotals) {
  /** Never asked here. */
  total(_meter: string, _scope: PublicId | undefined, _from: Date, _to: Date): Promise<number> {
    return Promise.resolve(0);
  }
}

/** A container that binds `totals` as `MeterTotals`, or nothing. */
function containerWith(totals: MeterTotals | undefined): Container {
  return {
    has: (type: unknown) => totals !== undefined && type === MeterTotals,
    get: () => totals,
  } as unknown as Container;
}

/** A delivery context that keeps what was audited. */
function context(): { ctx: ListenerContext; audited: Record<string, unknown>[] } {
  const audited: Record<string, unknown>[] = [];
  const ctx: ListenerContext = {
    eventId: "evt_1",
    occurredAt: new Date("2026-12-07T15:30:00.000Z"),
    scopeId: ACME,
    now: () => new Date("2026-12-07T15:30:01.000Z"),
    audit: (fields) => {
      audited.push(fields);
    },
  };
  return { ctx, audited };
}

/** One metered call of a `unique` meter. */
const EVENT = UsageRecorded.create({
  meter: "users.active",
  kind: MeterKind.Unique,
  value: 1,
  subject: "usr_1",
  key: "reports.report.run@1",
  callId: "call_1",
  scopeId: ACME,
});

describe(RollUpMeterTotalOnUsageRecordedListener, () => {
  it("records the call through the bound Postgres driver", async () => {
    const totals = new RecordingPostgresMeterTotalsDriver();
    const { ctx, audited } = context();

    await new RollUpMeterTotalOnUsageRecordedListener(containerWith(totals)).handle(EVENT, ctx);

    expect(totals.recorded).toEqual([
      {
        eventId: "evt_1",
        meter: "users.active",
        kind: MeterKind.Unique,
        value: 1,
        subject: "usr_1",
        scopeId: ACME,
        occurredAt: ctx.occurredAt,
      },
    ]);
    expect(audited).toEqual([{ meter: "users.active" }]);
  });

  it.each([
    ["another driver", new OtherMeterTotalsDriver()],
    ["no driver", undefined],
  ])("records nothing with %s bound", async (_what, totals) => {
    const { ctx, audited } = context();
    await expect(
      new RollUpMeterTotalOnUsageRecordedListener(containerWith(totals)).handle(EVENT, ctx),
    ).resolves.toBeUndefined();
    expect(audited).toEqual([]);
  });
});
