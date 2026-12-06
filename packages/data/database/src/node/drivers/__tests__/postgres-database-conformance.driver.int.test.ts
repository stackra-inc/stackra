/**
 * Stackra file contract:
 * Purpose: integration test: `PostgresDatabaseDriver`, the engine target's database, passes the shared `Database`
 *          conformance suite (`runDatabaseConformance`, ADR 0542 conformance plan) on a real Postgres, acting as a
 *          NOBYPASSRLS role on the suite's row-level-secured table.
 * Boundary: integration tier (`.int`, Testcontainers through `usePostgres`). The owner (the container's superuser)
 *           runs `databaseConformanceSql` once; every case acts as the role with `set local role`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0142 (every driver passes its port's suite); ADR 0542.
 */
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { databaseConformanceSql } from "#testing/functions/database-conformance-sql.function";
import { runDatabaseConformance } from "#testing/functions/run-database-conformance.function";
import { usePostgres } from "#testing/use-postgres";

/** The NOBYPASSRLS role the cases act as. */
const ROLE = "stackra_conformance_app";

const postgres = usePostgres({ entities: [] });

beforeAll(async () => {
  await postgres.database.em().execute(databaseConformanceSql(ROLE));
});

describe("PostgresDatabaseDriver conformance", () => {
  it("passes every case of the shared Database suite", async () => {
    const results = await runDatabaseConformance(async () => postgres.database, { role: ROLE });
    expect(results.map((result) => result.caseId)).toEqual([
      "database.commit",
      "database.savepoint",
      "database.scope-fail-closed",
      "database.scope-apart",
      "database.settings-no-leak",
      "database.timeouts",
    ]);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });
});
