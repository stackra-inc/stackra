/**
 * Stackra file contract:
 * Purpose: unit tests of `runDevSeeders`, the seeding a service's generated boot runs under `stackra dev` (V7): in
 *          `dev` it runs every listed `minimal` seeder through the shared runner, in list order (gen lists them in
 *          dependency order), printing one line per seeder; a second boot changes nothing (every seeder skipped as
 *          unchanged); a failing seeder stops the run with an error that names it; in `test`, `preview`, `staging` and
 *          `production` it refuses before it reads the ledger or builds a seeder.
 * Boundary: test only; the database is a stand-in that counts transactions, the ledger a map. The SQL ledger is
 *           covered by the gate's Postgres tier.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0190 (profiles); ADR 0325 (decision 7: seeds are resumable);
 *                     the loop 1 amendment of 2026-12-04 (A7, V7: seeds at boot in `dev` only).
 */
import type { EntityManager } from "@mikro-orm/postgresql";
import { Module } from "@stackra/container";
import { createTestingModule, registerWiring } from "@stackra/container/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { Seeder } from "#core/bases/seeder.base";
import { ACTIVE_DATABASE } from "#core/constants/active-database.constant";
import { Database } from "#core/ports/database.port";
import { runDevSeeders } from "#node/functions/run-dev-seeders.function";
import type { SeedLedger } from "#node/types/seed-ledger.type";
import type { SeederEntry } from "#node/types/seeder-entry.type";

/** A database stand-in that only counts transactions, enough for the runner. */
class CountingDatabase extends Database {
  transactions = 0;

  em(): EntityManager {
    throw new Error("not used");
  }

  async transaction<T>(work: () => Promise<T>): Promise<T> {
    this.transactions += 1;
    return work();
  }

  withScope<T>(_scopes: unknown, work: () => Promise<T>): Promise<T> {
    return work();
  }

  async close(): Promise<void> {
    await Promise.resolve();
  }
}

/** What the seeders below wrote, in order. */
const seeded: string[] = [];

class ScopeMinimalSeeder extends Seeder {
  async run(): Promise<void> {
    seeded.push("scope.minimal");
    await Promise.resolve();
  }
}

class OrdersMinimalSeeder extends Seeder {
  async run(): Promise<void> {
    seeded.push("orders.minimal");
    await Promise.resolve();
  }
}

class OrdersDemoSeeder extends Seeder {
  async run(): Promise<void> {
    seeded.push("orders.demo");
    await Promise.resolve();
  }
}

class BrokenMinimalSeeder extends Seeder {
  async run(): Promise<void> {
    await Promise.resolve();
    throw new Error("duplicate key");
  }
}

class DevSeedingModule extends Module {}

registerWiring({ member: "dev_seeding", root: DevSeedingModule, bindings: [] });

/** Dependency order, as gen lists it: the scope module before the orders module that depends on it. */
const SEEDERS: readonly SeederEntry[] = [
  { key: "scope.minimal", module: "scope", profile: "minimal", type: ScopeMinimalSeeder },
  { key: "orders.minimal", module: "orders", profile: "minimal", type: OrdersMinimalSeeder },
  { key: "orders.demo", module: "orders", profile: "demo", type: OrdersDemoSeeder },
];

/** A ledger in a map, counting reads so a refused run can be shown to read nothing. */
function memoryLedger(): SeedLedger & { readonly rows: Map<string, string>; reads: number } {
  const rows = new Map<string, string>();
  const ledger = {
    rows,
    reads: 0,
    applied: async () => {
      ledger.reads += 1;
      await Promise.resolve();
      return new Map(rows);
    },
    record: async (_member: string, run: { readonly key: string; readonly checksum: string }) => {
      await Promise.resolve();
      rows.set(run.key, run.checksum);
    },
  };
  return ledger;
}

let database: CountingDatabase;

beforeEach(() => {
  seeded.length = 0;
  database = new CountingDatabase();
  ACTIVE_DATABASE.current = database;
});

afterEach(() => {
  ACTIVE_DATABASE.current = undefined;
});

describe(runDevSeeders, () => {
  it("runs the minimal seeders in dependency order in dev, one line each", async () => {
    const container = await createTestingModule(DevSeedingModule).compile();
    const out: string[] = [];
    const result = await runDevSeeders({
      container,
      member: "dev_seeding",
      seeders: SEEDERS,
      environment: "dev",
      ledger: memoryLedger(),
      out: (text) => void out.push(text),
    });
    expect(result).toEqual({ ran: ["scope.minimal", "orders.minimal"], skipped: [] });
    expect(seeded).toEqual(["scope.minimal", "orders.minimal"]);
    expect(out.join("")).toBe(
      "seed at boot (dev, minimal): ran      scope.minimal\n" +
        "seed at boot (dev, minimal): ran      orders.minimal\n",
    );
  });

  it("changes nothing on a second boot: every seeder is skipped as unchanged", async () => {
    const container = await createTestingModule(DevSeedingModule).compile();
    const ledger = memoryLedger();
    const out: string[] = [];
    const base = {
      container,
      member: "dev_seeding",
      seeders: SEEDERS,
      environment: "dev",
      ledger,
      out: (text: string) => void out.push(text),
    };
    await runDevSeeders(base);
    const transactions = database.transactions;
    out.length = 0;
    seeded.length = 0;
    expect(await runDevSeeders(base)).toEqual({
      ran: [],
      skipped: ["scope.minimal", "orders.minimal"],
    });
    expect(seeded).toEqual([]);
    expect(database.transactions).toBe(transactions);
    expect(out.join("")).toBe(
      "seed at boot (dev, minimal): skipped  scope.minimal (unchanged)\n" +
        "seed at boot (dev, minimal): skipped  orders.minimal (unchanged)\n",
    );
  });

  it("stops at a failing seeder with an error that names it", async () => {
    const container = await createTestingModule(DevSeedingModule).compile();
    await expect(
      runDevSeeders({
        container,
        member: "dev_seeding",
        seeders: [
          SEEDERS[0] as SeederEntry,
          {
            key: "orders.minimal",
            module: "orders",
            profile: "minimal",
            type: BrokenMinimalSeeder,
          },
        ],
        environment: "dev",
        ledger: memoryLedger(),
        out: () => undefined,
      }),
    ).rejects.toThrow(
      "seeding at boot stopped: seeder orders.minimal failed (1 ran before it): duplicate key",
    );
  });

  it.each(["test", "preview", "staging", "production", ""])(
    "refuses in %j before it reads the ledger or runs a seeder",
    async (environment) => {
      const container = await createTestingModule(DevSeedingModule).compile();
      const ledger = memoryLedger();
      await expect(
        runDevSeeders({
          container,
          member: "dev_seeding",
          seeders: SEEDERS,
          environment,
          ledger,
          out: () => undefined,
        }),
      ).rejects.toThrow("seeding at boot runs only in dev");
      expect(ledger.reads).toBe(0);
      expect(seeded).toEqual([]);
      expect(database.transactions).toBe(0);
    },
  );
});
