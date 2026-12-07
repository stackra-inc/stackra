/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./node` entry: the Postgres, unit-of-work, replica-reads, idempotency and
 *          rate-limit drivers, the service-backed hold registry, the migration runner, the seed runner, the seeder runner
 *          (STA-1709) and its boot form under `stackra dev` (`runDevSeeders`, V7), the developer inspections
 *          (STA-2906), the direct URL
 *          reader, the health indicator, the primary connection resolver, the query budget driver and the slow-statement observer are
 *          exported, nothing else is.
 * Boundary: test only; no database is connected.
 * Runtime: node (vitest)
 * Governing contract: ADR 0294 (decision 15); ADR 0396; ADR 0022.
 */
import { describe, expect, it } from "@stackra/testing";

import * as node from "#node/index";

describe("@stackra/database/node", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(node).sort()).toEqual([
      "DatabaseHealthIndicatorDriver",
      "DatabaseQueryBudgetDriver",
      "DatabaseReplicaReadsDriver",
      "DatabaseRunner",
      "DatabaseUnitOfWorkDriver",
      "DbMigrateCommand",
      "DbRollbackCommand",
      "DbStatusCommand",
      "InspectionRefusedError",
      "LoggerQueryObserverDriver",
      "PostgresDatabaseDriver",
      "PostgresIdempotencyStoreDriver",
      "PostgresRateLimitStoreDriver",
      "PrimaryConnectionResolverDriver",
      "SeedPackStatusCommand",
      "ServiceHoldRegistryDriver",
      "applySeed",
      "backfill",
      "compileOrmFunctions",
      "databaseUrl",
      "describeSchema",
      "directDatabaseUrl",
      "migrate",
      "migrationStatus",
      "provideDatabaseUrl",
      "queryInScope",
      "readMigratedSchema",
      "rollback",
      "runDevSeeders",
      "runSeedEntry",
      "runSeeders",
      "seedState",
      "seederLedger",
      "seederOf",
    ]);
  });
});
