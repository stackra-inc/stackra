/**
 * Stackra file contract:
 * Purpose: unit tests of `SCHEDULER_CONFIG_SCHEMA` and `SCHEDULE_DRIVERS`: the driver enum names every shipped
 *          `ScheduleDriver` driver once, by its file prefix; the catch-up window takes a duration from one minute to
 *          one day; the misfire field takes a `Misfire` code; the Workers block defaults to one minute trigger and
 *          refuses an invalid expression or trigger cap.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decisions 4 and 26); ADR 0263 (decision 9); ADR 0542 (decision 4).
 */
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { SCHEDULE_DRIVERS } from "#core/constants/schedule-drivers.constant";
import { SCHEDULER_CONFIG_SCHEMA } from "#core/constants/scheduler-config-schema.constant";
import { MemoryScheduleDriver } from "#core/drivers/memory-schedule.driver";
import { PostgresScheduleDriver } from "#node/drivers/postgres-schedule.driver";

/** `MemoryScheduleDriver` to `memory`: the class name less the port and kind, in lower case. */
const driverName = (type: { readonly name: string }): string =>
  type.name.replace(/ScheduleDriver$/, "").toLowerCase();

/** Whether the schema takes `value` as the Workers block. */
const workers = (value: object): boolean =>
  SCHEDULER_CONFIG_SCHEMA.safeParse({ workers: value }).success;

describe("SCHEDULER_CONFIG_SCHEMA", () => {
  it("names every shipped driver once, as the schema's driver enum", () => {
    expect([...SCHEDULE_DRIVERS]).toEqual(
      [PostgresScheduleDriver, MemoryScheduleDriver].map(driverName),
    );
    expect(SCHEDULER_CONFIG_SCHEMA.shape.driver.unwrap().options).toEqual([...SCHEDULE_DRIVERS]);
  });

  it("takes a catch-up window from one minute to one day", () => {
    for (const catchUpWindow of [Duration.minutes(1), Duration.hours(6), Duration.days(1)])
      expect(SCHEDULER_CONFIG_SCHEMA.parse({ catchUpWindow }).catchUpWindow).toBe(catchUpWindow);
    for (const catchUpWindow of [Duration.seconds(59), Duration.days(2), "1h", 60])
      expect(SCHEDULER_CONFIG_SCHEMA.safeParse({ catchUpWindow }).success).toBe(false);
  });

  it("takes a Misfire code", () => {
    expect(SCHEDULER_CONFIG_SCHEMA.parse({ misfire: "skip" }).misfire).toBe("skip");
    expect(SCHEDULER_CONFIG_SCHEMA.safeParse({ misfire: "later" }).success).toBe(false);
  });

  it("defaults the Workers block and fills a partial one", () => {
    expect(SCHEDULER_CONFIG_SCHEMA.parse({}).workers).toEqual({
      mode: "tick",
      tickCron: "* * * * *",
      maxTriggers: 5,
    });
    expect(SCHEDULER_CONFIG_SCHEMA.parse({ workers: { mode: "triggers" } }).workers).toEqual({
      mode: "triggers",
      tickCron: "* * * * *",
      maxTriggers: 5,
    });
  });

  it("takes a five-field minute trigger and a trigger cap from 1 to 250", () => {
    expect(workers({ tickCron: "*/2 * * * *", maxTriggers: 250 })).toBe(true);
    expect(workers({ tickCron: "61 * * * *" })).toBe(false);
    expect(workers({ tickCron: "* * * *" })).toBe(false);
    expect(workers({ maxTriggers: 0 })).toBe(false);
    expect(workers({ maxTriggers: 251 })).toBe(false);
    expect(workers({ maxTriggers: 2.5 })).toBe(false);
    expect(workers({ mode: "every-second" })).toBe(false);
  });
});
