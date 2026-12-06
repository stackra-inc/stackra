/**
 * Stackra file contract:
 * Purpose: integration test: `HyperdriveDatabaseDriver` passes the shared `Database` conformance suite on a real
 *          Postgres reached through pgbouncer in transaction-pool mode, the stand-in for Hyperdrive's pooling: the run
 *          that proves `database.settings-no-leak` (no scope setting, timeout or role of one transaction is seen by the
 *          next on a reused server connection) and the rest of the port's rules, with every case inside an invocation
 *          (`hyperdriveInvocation`).
 * Boundary: integration tier (`.int`). Runs only where `STACKRA_WORKER_TEST_DIRECT_URL` (the owner, a direct
 *           connection) and `STACKRA_WORKER_TEST_PGBOUNCER_URL` (the same database through pgbouncer with
 *           `pool_mode=transaction`) are set, as the worker e2e job sets them; skipped elsewhere. The Worker binding is
 *           mocked to hand the pgbouncer URL to the driver, so `pg` runs over Node's sockets here and over
 *           `cloudflare:sockets` in workerd (the `worker` tier covers that).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0142; ADR 0542 (decision 3 and the conformance plan).
 */
import { buildConfig } from "@stackra/config";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { DatabaseConfig } from "#config/database.config";
import { ACTIVE_DATABASE } from "#core/constants/active-database.constant";
import { PostgresDatabaseDriver } from "#node/drivers/postgres-database.driver";
import { databaseConformanceSql } from "#testing/functions/database-conformance-sql.function";
import { runDatabaseConformance } from "#testing/functions/run-database-conformance.function";
import { HyperdriveDatabaseDriver } from "#worker/drivers/hyperdrive-database.driver";
import { hyperdriveInvocation } from "#worker/functions/hyperdrive-invocation.function";

/** The owner's direct connection, for the setup only. */
const DIRECT_URL = process.env["STACKRA_WORKER_TEST_DIRECT_URL"];

/** The same database through pgbouncer in transaction-pool mode. */
const POOLED_URL = process.env["STACKRA_WORKER_TEST_PGBOUNCER_URL"];

/** The NOBYPASSRLS role the cases act as. */
const ROLE = "stackra_conformance_app";

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) =>
    name === "HYPERDRIVE"
      ? { connectionString: process.env["STACKRA_WORKER_TEST_PGBOUNCER_URL"] }
      : undefined,
}));

describe.skipIf(DIRECT_URL === undefined || POOLED_URL === undefined)(
  "HyperdriveDatabaseDriver behind a transaction pool",
  () => {
    const state: { database?: HyperdriveDatabaseDriver } = {};

    beforeAll(async () => {
      const owner = await PostgresDatabaseDriver.connect({
        url: DIRECT_URL as string,
        entities: [],
      });
      try {
        await owner.em().execute(databaseConformanceSql(ROLE));
      } finally {
        await owner.close();
      }
      // the shipped timeouts, so the transaction-local timeouts subscriber runs behind the pool as in production
      state.database = await HyperdriveDatabaseDriver.connect({
        binding: "HYPERDRIVE",
        connections: 4,
        timeouts: buildConfig(DatabaseConfig).timeouts,
        entities: [],
      });
    });

    afterAll(async () => {
      await state.database?.close();
      ACTIVE_DATABASE.current = undefined;
    });

    it("passes every case of the shared Database suite, settings-no-leak included", async () => {
      const results = await runDatabaseConformance(
        async () => state.database as HyperdriveDatabaseDriver,
        { role: ROLE, around: hyperdriveInvocation },
      );
      expect(results.map((result) => result.caseId)).toContain("database.settings-no-leak");
      expect(results.flatMap((result) => result.mismatches)).toEqual([]);
    });
  },
);
