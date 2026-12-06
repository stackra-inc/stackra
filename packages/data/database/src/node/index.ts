/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/database until `stackra gen` writes the entry barrels
 *          (STA-339): `PostgresDatabaseDriver`, which gen's boot calls to connect with `databaseUrl()`, the url the
 *          generated Encore database hands `provideDatabaseUrl` (STA-1652), and `DatabaseUnitOfWorkDriver`, the
 *          action pipeline's unit of work on it, and `DatabaseReplicaReadsDriver`, its replica reads (STA-1504); the
 *          durable Postgres drivers of `@stackra/actions`' idempotency and rate-limit ports; `ServiceHoldRegistryDriver`,
 *          the `HoldRegistry` every service binds over its `HoldChannel`; `DatabaseRunner`, the three `db:*` commands (`DbMigrateCommand`, `DbRollbackCommand`, `DbStatusCommand`, STA-1731) and `SeedPackStatusCommand` (`seed-pack:status`, STA-1852); `migrate` and `rollback`, the runner
 *          `stackra db` calls; `seedState` and `applySeed`, the runner `stackra seed-pack` calls; `runSeeders`,
 *          `runSeedEntry`, `seederLedger` and `seederOf`, the seeder runner a service's generated seed entry calls (STA-1709),
 *          and `runDevSeeders`, the same runner as a service's generated boot calls it under `stackra dev` (V7);
 *          `backfill`, a `Backfill`'s run on the direct URL, which the backfill's queue job calls (STA-1406);
 *          `compileOrmFunctions`, MikroORM's entity functions generated ahead of time for a Workers build, whose
 *          Hyperdrive driver may not generate code at runtime (ADR 0542), and its `CompiledOrmFunctions`;
 *          `DatabaseHealthIndicatorDriver`, the `/readyz` probe; `describeSchema`, `queryInScope` and `migrationStatus`, the
 *          read-only developer inspections `stackra db:schema`, `db:query` and `db:migrations:status` (and the local
 *          MCP's `db_*` tools) call, with their `InspectionRefusedError` (STA-2906); `PrimaryConnectionResolverDriver`, the free one-pool
 *          `ConnectionResolver` (stackra-310); `DatabaseQueryBudgetDriver`, the action pipeline's `QueryBudget` (N+1
 *          guard), and `LoggerQueryObserverDriver`, the slow-statement log (stackra-282). The partition upkeep,
 *          retention and time series rollup jobs live in @stackra/data-maintenance (ADR 0462 decision 1) and call
 *          `maintainAllPartitions`, `pruneAllRecords` and `rollUpAllTimeSeries` of the `.` entry. This package's
 *          migrations under `database/migrations/` are found by their path and not exported.
 * Boundary: names each re-export and declares nothing. Server only: the entry that starts MikroORM, so it stays out of
 *           the `.` entry that the models and services import.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note; ADR 0396; the STA-347 stand-in barrel decision.
 */
export { DatabaseRunner } from "#node/services/database-runner.service";
export { DbMigrateCommand } from "#node/commands/db-migrate.command";
export { DbRollbackCommand } from "#node/commands/db-rollback.command";
export { DbStatusCommand } from "#node/commands/db-status.command";
export { SeedPackStatusCommand } from "#node/commands/seed-pack-status.command";
export { DatabaseHealthIndicatorDriver } from "#node/drivers/database-health-indicator.driver";
export { DatabaseQueryBudgetDriver } from "#node/drivers/database-query-budget.driver";
export { DatabaseReplicaReadsDriver } from "#node/drivers/database-replica-reads.driver";
export { DatabaseUnitOfWorkDriver } from "#node/drivers/database-unit-of-work.driver";
export { LoggerQueryObserverDriver } from "#node/drivers/logger-query-observer.driver";
export { PostgresDatabaseDriver } from "#node/drivers/postgres-database.driver";
export { PostgresIdempotencyStoreDriver } from "#node/drivers/postgres-idempotency-store.driver";
export { PostgresRateLimitStoreDriver } from "#node/drivers/postgres-rate-limit-store.driver";
export { PrimaryConnectionResolverDriver } from "#node/drivers/primary-connection-resolver.driver";
export { ServiceHoldRegistryDriver } from "#node/drivers/service-hold-registry.driver";
export { InspectionRefusedError } from "#node/errors/inspection-refused.error";
export { applySeed } from "#node/functions/apply-seed.function";
export { compileOrmFunctions } from "#node/functions/compile-orm-functions.function";
export type { CompiledOrmFunctions } from "#node/types/compiled-orm-functions.type";
export { databaseUrl } from "#node/functions/database-url.function";
export { describeSchema } from "#node/functions/describe-schema.function";
export { directDatabaseUrl } from "#node/functions/direct-database-url.function";
export { backfill } from "#node/functions/backfill.function";
export { migrate } from "#node/functions/migrate.function";
export { migrationStatus } from "#node/functions/migration-status.function";
export type { MigrationFileStatus } from "#node/types/migration-file-status.type";
export type { MigrationStatus } from "#node/types/migration-status.type";
export { provideDatabaseUrl } from "#node/functions/provide-database-url.function";
export { queryInScope } from "#node/functions/query-in-scope.function";
export { readMigratedSchema } from "#node/functions/read-migrated-schema.function";
export type { SchemaColumn } from "#node/types/schema-column.type";
export type { SchemaDescription } from "#node/types/schema-description.type";
export type { SchemaPolicy } from "#node/types/schema-policy.type";
export type { SchemaTable } from "#node/types/schema-table.type";
export type { ScopedQuery } from "#node/types/scoped-query.type";
export type { ScopedQueryResult } from "#node/types/scoped-query-result.type";
export type { SeedLedger } from "#node/types/seed-ledger.type";
export type { SeederEntry } from "#node/types/seeder-entry.type";
export { rollback } from "#node/functions/rollback.function";
export { runDevSeeders } from "#node/functions/run-dev-seeders.function";
export { runSeedEntry } from "#node/functions/run-seed-entry.function";
export { runSeeders } from "#node/functions/run-seeders.function";
export { seedState } from "#node/functions/seed-state.function";
export { seederLedger } from "#node/functions/seeder-ledger.function";
export { seederOf } from "#node/functions/seeder-of.function";
