/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./testing` entry of @stackra/database until `stackra gen` writes the entry barrels
 *          (STA-339): `Factory` and `Faker` for `database/factories/`, the `usePostgres()` fixture, the PGlite
 *          `MemoryDatabaseDriver` of the unit tier, and the plugin that connects it and adds `.seed(...)`,
 *          `app.transaction(...)` and `app.repository(...)` to the testing module, and `strictLoading`, the N+1 guard of
 *          a test (stackra-282), and `checkMigrations`, the apply, revert and re-apply check of a compiled migrations
 *          folder (STA-1689).
 * Boundary: names each re-export and declares nothing; the plugin registers itself when its module loads, and
 *           `sideEffects` stays `false` because only tests load `./testing` and never tree-shake it. The only entry that
 *           imports Faker, Testcontainers or PGlite, so a runtime entry never loads them (ADR 0269 decision 3).
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0269 (decision 3); the STA-347 stand-in barrel decision.
 */
export { Factory } from "#testing/bases/factory.base";
export { DATABASE_TESTING_PLUGIN } from "#testing/constants/database-testing-plugin.constant";
export { MemoryDatabaseDriver } from "#testing/drivers/memory-database.driver";
export { assertRowSecurity } from "#testing/functions/assert-row-security.function";
export { checkMigrations } from "#testing/functions/check-migrations.function";
export { registerSeederDeps } from "#testing/functions/register-seeder-deps.function";
export { strictLoading } from "#testing/functions/strict-loading.function";
export type { Counted } from "#testing/types/counted.type";
export type { Faker } from "#testing/types/faker.type";
export type { MigrationTarget } from "#testing/types/migration-target.type";
export type { PostgresFixture } from "#testing/types/postgres-fixture.type";
export type { RowSecurityOptions } from "#testing/types/row-security-options.type";
export type { StrictLoadingOptions } from "#testing/types/strict-loading-options.type";
export type { UsePostgresOptions } from "#testing/types/use-postgres-options.type";
export { usePostgres } from "#testing/use-postgres";
export { databaseConformanceSql } from "#testing/functions/database-conformance-sql.function";
export { runDatabaseConformance } from "#testing/functions/run-database-conformance.function";
export type { DatabaseConformanceOptions } from "#testing/types/database-conformance-options.type";
export type { DatabaseConformanceResult } from "#testing/types/database-conformance-result.type";
