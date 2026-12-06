/**
 * Stackra file contract:
 * Purpose: integration tests of `PostgresLockDriver` on a real Postgres: it passes the shared lock conformance suite
 *          (two drivers, each holder in its own transaction and connection, act as two processes), except the cases
 *          its file contract rules out: a transaction-scoped advisory lock never lapses while its transaction lives
 *          and has nothing to renew (`lock.ttl`, `lock.renew`); and a lock taken through a transaction-pooled
 *          connection holds no session state (the database is left with no advisory lock after every holder ended),
 *          which is what makes it worker-safe over Hyperdrive.
 * Boundary: integration tier (`.int`), on the testbed's throwaway Postgres (`TESTBED_POSTGRES_HOST`, user `postgres`
 *           with trust auth), skipped without it. A fresh database per run, the package's own migration applied, and
 *           the database dropped afterwards. The URL is built here from the host; no secret is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0149 (decisions 1 to 3); ADR 0182 (integration tier); ADR 0542 (conformance plan;
 *                     worker-safe node drivers); ADR 0022; ADR 0269.
 */
import { randomUUID } from "node:crypto";

import { Duration } from "@stackra/contracts";
import { compileMigration } from "@stackra/database";
import { PostgresDatabaseDriver } from "@stackra/database/node";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { CreateLockTokensMigration } from "#node/database/migrations/0001-create-lock-tokens.migration";
import { PostgresLockDriver } from "#node/drivers/postgres-lock.driver";
import { runLockConformance } from "#testing/functions/run-lock-conformance.function";

/** The testbed's throwaway Postgres; unset on a laptop and in plain CI, where the file is skipped. */
const HOST = process.env["TESTBED_POSTGRES_HOST"];

/** The connection string of database `name` on the testbed's Postgres. */
const urlOf = (name: string): string => `postgres://postgres@${HOST ?? "localhost"}:5432/${name}`;

const state: { admin?: PostgresDatabaseDriver; database?: PostgresDatabaseDriver; name: string } = {
  name: `locking_${randomUUID().replaceAll("-", "").slice(0, 12)}`,
};

/** The connected test database. */
function database(): PostgresDatabaseDriver {
  if (state.database === undefined) throw new Error("the test database did not connect");
  return state.database;
}

describe.skipIf(HOST === undefined)("PostgresLockDriver on Postgres", () => {
  beforeAll(async () => {
    state.admin = await PostgresDatabaseDriver.connect({ url: urlOf("postgres"), entities: [] });
    // raw-sql: a throwaway database for this file, as the superuser
    await state.admin.orm.schema.execute(`create database "${state.name}"`, { wrap: false });
    const connected = await PostgresDatabaseDriver.connect({
      url: urlOf(state.name),
      entities: [],
    });
    state.database = connected;
    const migration = compileMigration(CreateLockTokensMigration, {
      schema: "locking",
      createsSchema: true,
    });
    for (const step of migration.steps)
      await connected.orm.schema.execute(step.sql.join(";\n"), { wrap: step.transactional });
  });

  afterAll(async () => {
    await state.database?.close();
    // raw-sql: drop this file's database once its connections are closed
    await state.admin?.orm.schema.execute(`drop database if exists "${state.name}" with (force)`, {
      wrap: false,
    });
    await state.admin?.close();
  });

  it("passes the lock conformance suite but for ttl and renewal, which a transaction lock has none of", async () => {
    const results = await runLockConformance(() => new PostgresLockDriver(database()), {
      skip: ["lock.ttl", "lock.renew"],
    });
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
    expect(results.map((result) => result.caseId)).toEqual([
      "lock.exclusive",
      "lock.all-or-none",
      "lock.fencing",
      "lock.release-own",
    ]);
  });

  it("leaves no advisory lock on any session once its transaction ended", async () => {
    const driver = new PostgresLockDriver(database());
    await driver.within(async () => {
      const lease = await driver.tryAcquire(
        ["pooled:a", "pooled:b"],
        "owner-a",
        Duration.seconds(5),
      );
      expect(lease).toBeDefined();
    });
    // raw-sql: the catalogue of held advisory locks, read in a fresh transaction
    const rows = (await database().transaction(() =>
      database()
        .em()
        .execute("select count(*)::int as held from pg_locks where locktype = 'advisory'"),
    )) as unknown as readonly { readonly held: number }[];
    expect(rows[0]?.held).toBe(0);
  });
});
