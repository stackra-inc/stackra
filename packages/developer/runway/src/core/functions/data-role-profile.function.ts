/**
 * Stackra file contract:
 * Purpose: `dataRoleProfile(database, kind)`, one login kind's profile for a database (ADR 0544 decision 6): the
 *          default role profile (`DATA_DEFAULTS.database.roles`) with the database's `roles.<kind>` overrides applied
 *          field by field, every field filled. `dataSpecsOf` and the Pigsty inventory both read it, so the limits and
 *          timeouts a plan checks are the ones the inventory renders.
 * Boundary: pure; a field the database leaves out keeps its default (an explicit `undefined` never wins).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 6; proposed, STA-3616).
 */
import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import type { DataRoleKind } from "#core/enums/data-role-kind.enum";
import type { DataDatabase } from "#core/types/data-database.type";

/**
 * The filled profile of `kind` in `database`.
 *
 * @example
 * dataRoleProfile(mainDb, "app").statementTimeout; // "30s" unless the database overrides it
 */
export function dataRoleProfile(
  database: Pick<DataDatabase, "roles">,
  kind: Exclude<DataRoleKind, "owner">,
): {
  readonly enabled: boolean;
  readonly connectionLimit: number;
  readonly statementTimeout: string;
  readonly lockTimeout: string;
  readonly idleInTransactionTimeout: string;
  readonly transactionTimeout: string;
  readonly rotateDays: number;
} {
  const base = DATA_DEFAULTS.database.roles[kind];
  const own = database.roles[kind];
  return {
    enabled: own?.enabled ?? base.enabled,
    connectionLimit: own?.connectionLimit ?? base.connectionLimit,
    statementTimeout: own?.statementTimeout ?? base.statementTimeout,
    lockTimeout: own?.lockTimeout ?? base.lockTimeout,
    idleInTransactionTimeout: own?.idleInTransactionTimeout ?? base.idleInTransactionTimeout,
    transactionTimeout: own?.transactionTimeout ?? base.transactionTimeout,
    rotateDays: own?.rotateDays ?? base.rotateDays,
  };
}
