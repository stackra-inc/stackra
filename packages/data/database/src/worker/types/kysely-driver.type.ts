/**
 * Stackra file contract:
 * Purpose: `KyselyDriver`, the Kysely driver of a Postgres dialect: what acquires, frames (begin, savepoint, commit,
 *          rollback) and releases connections, and what each Worker invocation opens and destroys.
 * Boundary: a type only, derived from `KyselyDialect`, so it follows MikroORM's Kysely version.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3).
 */
import type { KyselyDialect } from "#worker/types/kysely-dialect.type";

/** The Kysely driver of a dialect. */
export type KyselyDriver = ReturnType<KyselyDialect["createDriver"]>;
