/**
 * Stackra file contract:
 * Purpose: `purgeChain(database, table, cutoff)`, the one way the retention jobs delete chained rows (STA-3977 F1):
 *          a call of the table's database purge function (`access_log.purge_access_log_entries` or
 *          `access_log.purge_audit_log_entries`, migration 0006), which deletes the rows recorded before `cutoff` in
 *          the call's tenant and refuses a cutoff inside its retention floor.
 * Boundary: node only; one raw SQL statement through the context's entity manager, so it joins the job's transaction
 *           and tenant setting. The function, not this code, decides what may be deleted: the runtime login has no
 *           DELETE on the tables and the row trigger refuses any other delete. Returns the count the function
 *           reports (Postgres sends a `bigint` as a string, so it is converted).
 * Runtime: node
 * Governing contract: ADR 0160 (decision 1: raw SQL with its reason); ADR 0212 (decision 6, amendment of 2026-12-09);
 *                     STA-3977.
 */
import type { Database } from "@stackra/database";

/** The chained tables and their purge functions. */
const PURGE_FUNCTIONS = {
  access_log_entries: '"access_log"."purge_access_log_entries"',
  audit_log_entries: '"access_log"."purge_audit_log_entries"',
} as const;

/** The entity manager's raw SQL surface. */
interface Sql {
  /** Runs `statement` with `params` bound in order. */
  execute: (statement: string, params: readonly unknown[]) => Promise<unknown>;
}

/** The row the purge function answers. */
type PurgedRow = { readonly deleted: number | string | null };

/**
 * Deletes `table`'s rows recorded before `cutoff` in the call's tenant.
 *
 * @param database - the service's database, in the job's transaction.
 * @param table - which chained table.
 * @param cutoff - rows recorded before it go.
 * @returns how many rows were deleted.
 * @throws the database's refusal (SQLSTATE 22023) when `cutoff` is inside the table's retention floor.
 * @example
 * const deleted = await purgeChain(database, "audit_log_entries", cutoff);
 */
export async function purgeChain(
  database: Database,
  table: keyof typeof PURGE_FUNCTIONS,
  cutoff: Date,
): Promise<number> {
  const sql = database.em() as unknown as Sql;
  const [row] = (await sql.execute(
    // raw-sql: the purge function is the only delete the append-only tables accept, with its floor in the database
    `select ${PURGE_FUNCTIONS[table]}(?) as deleted`,
    [cutoff],
  )) as readonly PurgedRow[];
  return Number(row?.deleted ?? 0);
}
