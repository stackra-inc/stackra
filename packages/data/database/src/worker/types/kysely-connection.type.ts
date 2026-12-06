/**
 * Stackra file contract:
 * Purpose: `KyselyConnection`, one Kysely database connection as a driver hands it out: what the routed driver
 *          remembers the owner of between its acquire and its release.
 * Boundary: a type only, derived from `KyselyDriver`, so it follows MikroORM's Kysely version.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3).
 */
import type { KyselyDriver } from "#worker/types/kysely-driver.type";

/** One Kysely database connection. */
export type KyselyConnection = Awaited<ReturnType<KyselyDriver["acquireConnection"]>>;
