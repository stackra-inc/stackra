/**
 * Stackra file contract:
 * Purpose: `RoutedDialect`, the four factories of a Kysely dialect (driver, query compiler, adapter, introspector) as
 *          MikroORM's `driverOptions` takes a ready dialect: what `routedDialect` builds for the Hyperdrive driver.
 * Boundary: a type only, picked from `KyselyDialect`, so it carries none of the class's private state.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3).
 */
import type { KyselyDialect } from "#worker/types/kysely-dialect.type";

/** A Kysely dialect, by its four factories. */
export type RoutedDialect = Pick<
  KyselyDialect,
  "createDriver" | "createQueryCompiler" | "createAdapter" | "createIntrospector"
>;
