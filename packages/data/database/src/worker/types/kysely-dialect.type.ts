/**
 * Stackra file contract:
 * Purpose: `KyselyDialect`, the Kysely dialect MikroORM's Postgres connection builds (`PostgresDialect`): the query
 *          compiler, adapter, introspector and driver factory the Hyperdrive driver routes through.
 * Boundary: a type only, read off `@mikro-orm/postgresql`'s own `PostgreSqlConnection.createKyselyDialect` signature,
 *           so this package names neither `kysely` nor `pg` as a dependency (both stay MikroORM's) and the type always
 *           matches the version the ORM runs.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3); ADR 0097 (decision 2: only this package imports the ORM).
 */
import type { PostgreSqlConnection } from "@mikro-orm/postgresql";

/** The Kysely dialect MikroORM's Postgres connection builds. */
export type KyselyDialect = ReturnType<PostgreSqlConnection["createKyselyDialect"]>;
