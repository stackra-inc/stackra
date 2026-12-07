/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresMeterTotalsDriver`: `total` refuses a window that is not whole UTC days, answers 0 for
 *          no rows, the sum for count and sum, the largest for max, the latest for last and the distinct count for
 *          unique, and refuses a meter rolled up under two kinds (across days, or `mixed` on one day); `record` claims the event id first and counts nothing
 *          for a redelivery, upserts the call into its UTC day in its own scope, and stores a unique meter's subject
 *          only as its SHA-256.
 * Boundary: test only; the database is a stand-in whose entity manager records each statement and answers from a
 *           script. The SQL itself, the tenant policies and the isolation run on real Postgres in the `.int` test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0216 (decisions 3 and 5, as amended 2026-12-07); ADR 0160; STA-3542.
 */
import { MeterKind, type PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { PostgresMeterTotalsDriver } from "#node/drivers/postgres-meter-totals.driver";

/** The asked scope. */
const ACME = "scp_01j9z3k4m5n6p7q8r9s0t1v2w1" as PublicId;

/** December 2026, a month quota window. */
const FROM = new Date("2026-12-01T00:00:00.000Z");

/** Its exclusive end. */
const TO = new Date("2027-01-01T00:00:00.000Z");

/** The SHA-256 of "usr_1", hex. */
const USR_1_SHA256 = "ac9852aff2e92a734c6c3f72ac9270f1d0661639b6080ee5e964182d0181a7a1";

/** A driver over an entity manager that answers each statement from `answer` and records it. */
function driver(answer: (sql: string) => unknown[] = () => []) {
  const executed: [string, readonly unknown[]][] = [];
  const em = {
    execute: async (sql: string, params: readonly unknown[]) => {
      executed.push([sql, params]);
      return answer(sql);
    },
  };
  const database = { em: () => em } as unknown as Database;
  return { totals: new PostgresMeterTotalsDriver(database), executed };
}

describe(PostgresMeterTotalsDriver, () => {
  describe("total", () => {
    it.each([
      ["a start inside a day", new Date("2026-12-01T09:00:00Z"), TO],
      ["an end inside a day", FROM, new Date("2026-12-31T12:00:00Z")],
      ["an end before the start", TO, FROM],
    ])("refuses %s without asking", async (_what, from, to) => {
      const { totals, executed } = driver();
      await expect(totals.total("ai.tokens", ACME, from, to)).rejects.toBeInstanceOf(RangeError);
      expect(executed).toEqual([]);
    });

    it("answers 0 for a meter with no usage in the window", async () => {
      const { totals, executed } = driver();
      await expect(totals.total("ai.tokens", ACME, FROM, TO)).resolves.toBe(0);
      expect(executed[0]?.[1]).toEqual([ACME, "ai.tokens", FROM, TO]);
      expect(executed[0]?.[0]).toContain("tenant_id is not distinct from");
    });

    it.each([
      [MeterKind.Count, 12],
      [MeterKind.Sum, 12],
      [MeterKind.Max, 9],
      [MeterKind.Last, 4],
    ])("answers a %s meter from its day rows", async (kind, expected) => {
      const { totals } = driver(() => [{ kind, summed: "12.000000", largest: "9", latest: 4 }]);
      await expect(totals.total("m", ACME, FROM, TO)).resolves.toBe(expected);
    });

    it("answers a unique meter with its distinct values over the window", async () => {
      const { totals, executed } = driver((sql) =>
        sql.includes("count(distinct")
          ? [{ n: "3" }]
          : [{ kind: MeterKind.Unique, summed: 0, largest: 0, latest: 0 }],
      );
      await expect(totals.total("users.active", ACME, FROM, TO)).resolves.toBe(3);
      expect(executed[1]?.[1]).toEqual([ACME, "users.active", FROM, TO]);
    });

    it("reads a platform-wide total from the rows with no scope", async () => {
      const { totals, executed } = driver();
      await totals.total("ai.tokens", undefined, FROM, TO);
      expect(executed[0]?.[1]).toEqual([null, "ai.tokens", FROM, TO]);
    });

    it("refuses a meter rolled up under two kinds", async () => {
      const { totals } = driver(() => [
        { kind: MeterKind.Sum, summed: 1, largest: 1, latest: 1 },
        { kind: MeterKind.Max, summed: 1, largest: 1, latest: 1 },
      ]);
      await expect(totals.total("m", ACME, FROM, TO)).rejects.toThrow(/both sum and max/);
    });

    it("refuses a meter rolled up under two kinds on one day", async () => {
      const { totals } = driver(() => [{ kind: "mixed", summed: 1, largest: 1, latest: 1 }]);
      await expect(totals.total("m", ACME, FROM, TO)).rejects.toThrow(/two kinds on one day/);
    });
  });

  describe("record", () => {
    const at = new Date("2026-12-07T15:30:00.000Z");
    const day = new Date("2026-12-07T00:00:00.000Z");

    it("claims the event, then adds the call to its UTC day in its scope", async () => {
      const { totals, executed } = driver((sql) =>
        sql.includes("meter_events") ? [{ event_id: "evt_1" }] : [],
      );
      await expect(
        totals.record({
          eventId: "evt_1",
          meter: "ai.tokens",
          kind: MeterKind.Sum,
          value: 900,
          scopeId: ACME,
          occurredAt: at,
        }),
      ).resolves.toBe(true);
      expect(executed.map(([, params]) => params)).toEqual([
        ["evt_1", at],
        [ACME, "ai.tokens", day, MeterKind.Sum, 900, at],
      ]);
      expect(executed[1]?.[0]).toContain("on conflict (tenant_id, scope_id, meter, day) do update");
      // a second value of another kind on the same day marks the row mixed instead of re-labelling it
      expect(executed[1]?.[0]).toContain("else 'mixed' end");
    });

    it("counts nothing for an event id counted before", async () => {
      const { totals, executed } = driver();
      await expect(
        totals.record({
          eventId: "evt_1",
          meter: "ai.tokens",
          kind: MeterKind.Count,
          value: 1,
          occurredAt: at,
        }),
      ).resolves.toBe(false);
      expect(executed).toHaveLength(1);
    });

    it("stores a unique meter's subject only as its SHA-256", async () => {
      const { totals, executed } = driver((sql) =>
        sql.includes("meter_events") ? [{ event_id: "evt_2" }] : [],
      );
      await totals.record({
        eventId: "evt_2",
        meter: "users.active",
        kind: MeterKind.Unique,
        value: 1,
        subject: "usr_1",
        occurredAt: at,
      });
      const [, rollup, subject] = executed;
      expect(rollup?.[1]).toEqual([null, "users.active", day, MeterKind.Unique, 0, at]);
      expect(subject?.[1]).toEqual([null, "users.active", day, USR_1_SHA256]);
    });
  });
});
