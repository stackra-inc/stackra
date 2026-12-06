/**
 * Stackra file contract:
 * Purpose: the shared `ScheduleDriver` conformance suite (`runScheduleConformance`) on `PostgresScheduleDriver` over a
 *          real Postgres with the scheduler migrations applied: every case passes, the transaction one included (a
 *          failed `requiresNew` transaction rolls its fire and watermark back), and two callers recording one slot at
 *          once get one `true` from the fire table's primary key.
 * Boundary: integration tier (`.int`): runs only where `TESTBED_POSTGRES_HOST` names a Postgres and is skipped
 *           elsewhere. One fresh database for the file (`ownerPostgres`); the suite runs as the superuser, whose rows
 *           are platform rows, because the store rules are the suite's subject. Row security across owners is the
 *           isolation test's (`scheduler-isolation.int.test.ts`), run as the NOBYPASSRLS service role. The same driver
 *           runs on the Workers target over the `hyperdrive` database driver; its own run there is the `worker` tier's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0182
 *                     (integration tier); ADR 0148 (decisions 4 and 5).
 */
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { HOST, ownerPostgres } from "#node/__tests__/fixtures/owner-postgres.fixture";
import type { OwnerPostgres } from "#node/__tests__/fixtures/owner-postgres.fixture";
import { PostgresScheduleDriver } from "#node/drivers/postgres-schedule.driver";
import { runScheduleConformance } from "#testing/functions/run-schedule-conformance.function";

describe.skipIf(HOST === undefined)("PostgresScheduleDriver conformance", () => {
  let postgres: OwnerPostgres;

  beforeAll(async () => {
    postgres = await ownerPostgres();
  }, 120_000);

  afterAll(async () => {
    await postgres?.close();
  });

  it("meets every case of the ScheduleDriver suite, the transaction one included", async () => {
    const driver = new PostgresScheduleDriver(postgres.database);
    const results = await runScheduleConformance(() => driver);
    expect(results.map((result) => result.caseId)).toHaveLength(7);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("meets it again over the same database: no case reads another run's rows", async () => {
    const results = await runScheduleConformance(
      () => new PostgresScheduleDriver(postgres.database),
    );
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });
});
