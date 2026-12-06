/**
 * Stackra file contract:
 * Purpose: `routedDialect(base, current)`, the Kysely dialect the isolate's MikroORM is built with on the Workers target:
 *          Postgres's own query compiler, adapter and introspector (from `base`), and a `RoutedKyselyDriver` that takes
 *          every connection from the running invocation's driver (`current`).
 * Boundary: `base` is read lazily, the first time MikroORM builds its Kysely client (its first query), because the
 *           connection that makes it exists only once the ORM is constructed; it is read once and never connects (its
 *           pg pool is never asked for a client). The compiler, adapter and introspector are stateless, so the
 *           isolate shares them; only connections are per invocation.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3).
 */
import type { KyselyDialect } from "#worker/types/kysely-dialect.type";
import type { KyselyDriver } from "#worker/types/kysely-driver.type";
import type { RoutedDialect } from "#worker/types/routed-dialect.type";
import { RoutedKyselyDriver } from "#worker/values/routed-kysely-driver.value";

/**
 * A dialect whose connections come from the running invocation.
 *
 * @example
 * const dialect = routedDialect(() => connection.createKyselyDialect({}), () => requireInvocation().driver);
 */
export function routedDialect(
  base: () => KyselyDialect,
  current: () => KyselyDriver,
): RoutedDialect {
  let postgres: KyselyDialect | undefined;
  // the base dialect is built on first use and kept: its compiler, adapter and introspector hold no connection
  const dialect = (): KyselyDialect => (postgres ??= base());
  return {
    createDriver: () => new RoutedKyselyDriver(current),
    createQueryCompiler: () => dialect().createQueryCompiler(),
    createAdapter: () => dialect().createAdapter(),
    createIntrospector: (db) => dialect().createIntrospector(db),
  };
}
