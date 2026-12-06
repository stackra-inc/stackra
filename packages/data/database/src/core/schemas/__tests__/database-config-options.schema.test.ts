/**
 * Stackra file contract:
 * Purpose: unit and type tests of `DatabaseConfigOptions`: its initializers equal the shipped schema's defaults (a two
 *          second, critical probe, the pg pool defaults, a five-second read-your-writes window, no region, the query guard, five seconds of replica lag read once a second with
 *          no overrides, the Hyperdrive binding, connections and pooled hosts), reads the replica overrides and refuses an unknown area or place, its fields match the schema's output type exactly, and it registers that schema.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 26); ADR 0473.
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";
import type { Assert, Fields, Same } from "@stackra/validation";
import type { z } from "zod";

import { DATABASE_CONFIG_SCHEMA } from "#core/constants/database-config-schema.constant";
import { DatabaseConfigOptions } from "#core/schemas/database-config-options.schema";

/** The check gen writes for a shape and its schema. */
type DatabaseConfigOptions$Check = Assert<
  Same<z.output<typeof DATABASE_CONFIG_SCHEMA>, Fields<DatabaseConfigOptions>>
>;

/** The health timeout the shipped schema reads from `timeout`. */
function timeoutOf(timeout: string): string {
  return DATABASE_CONFIG_SCHEMA.parse({ health: { timeout } }).health.timeout;
}

describe("DatabaseConfigOptions", () => {
  it("has the schema's defaults as its initializers", () => {
    expect({ ...new DatabaseConfigOptions() }).toEqual(DATABASE_CONFIG_SCHEMA.parse({}));
    expect(DATABASE_CONFIG_SCHEMA.parse({})).toEqual({
      driver: "postgres",
      health: { timeout: "PT2S", critical: true, rowSecurity: false },
      timeouts: { statement: "PT30S", lock: "PT10S", idleInTransaction: "PT1M" },
      pool: { max: 10, min: 0, idleTimeout: "PT10S" },
      readYourWrites: "PT5S",
      region: "",
      queries: { slow: "PT0.5S", repeats: 10, strict: false },
      replicaReads: { maxLag: "PT5S", probeEvery: "PT1S", queries: {}, areas: {} },
      hyperdrive: { binding: "HYPERDRIVE", connections: 4, pooledHosts: [".hyperdrive.local"] },
    });
  });

  it("reads the replica overrides and refuses an unknown area or place (STA-1464)", () => {
    expect(
      DATABASE_CONFIG_SCHEMA.parse({
        replicaReads: {
          maxLag: "2s",
          queries: { "visit.list": "primary" },
          areas: { admin: "replica" },
        },
      }).replicaReads,
    ).toEqual({
      maxLag: "PT2S",
      probeEvery: "PT1S",
      queries: { "visit.list": "primary" },
      areas: { admin: "replica" },
    });
    for (const replicaReads of [
      { areas: { partner: "replica" } },
      { queries: { "visit.list": "secondary" } },
      { maxLag: "a while" },
    ])
      expect(DATABASE_CONFIG_SCHEMA.safeParse({ replicaReads }).success).toBe(false);
  });

  it("matches its schema's output type exactly", () => {
    expectTypeOf<DatabaseConfigOptions$Check>().toEqualTypeOf<true>();
  });

  it("registers its schema for itself", () => {
    expect(schemaOf(DatabaseConfigOptions)).toBe(DATABASE_CONFIG_SCHEMA);
  });

  it("takes a Hyperdrive binding name and a connection count Workers can open, and refuses others", () => {
    expect(
      DATABASE_CONFIG_SCHEMA.parse({ driver: "hyperdrive", hyperdrive: { binding: "PG" } }),
    ).toMatchObject({
      driver: "hyperdrive",
      hyperdrive: { binding: "PG", connections: 4, pooledHosts: [".hyperdrive.local"] },
    });
    expect(DATABASE_CONFIG_SCHEMA.safeParse({ hyperdrive: { binding: "pg" } }).success).toBe(false);
    expect(DATABASE_CONFIG_SCHEMA.safeParse({ hyperdrive: { connections: 7 } }).success).toBe(
      false,
    );
    expect(DATABASE_CONFIG_SCHEMA.safeParse({ hyperdrive: { connections: 0 } }).success).toBe(
      false,
    );
  });

  it("reads a health timeout in either duration form into the canonical one, and refuses one that is not a duration", () => {
    expect(timeoutOf("PT1S")).toBe("PT1S");
    expect(timeoutOf("1500ms")).toBe("PT1.5S");
    expect(DATABASE_CONFIG_SCHEMA.safeParse({ health: { timeout: "one second" } }).success).toBe(
      false,
    );
  });
});
