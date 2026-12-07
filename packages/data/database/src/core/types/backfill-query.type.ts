/**
 * Stackra file contract:
 * Purpose: `BackfillQuery`, how a backfill runs one SQL statement on its session and reads its rows: the statement's
 *          text with `?` placeholders, and the values that fill them.
 * Boundary: a type only. Every value travels in `params`, one per `?` in order, and the session binds it (the node
 *           session through MikroORM's `execute(sql, params)`, as the repository's other Postgres drivers run theirs);
 *           an array value fills an `in (?)` list, one bound value per element. The text holds only fixed SQL, quoted
 *           names and a backfill's declared fragments, never a value (ADR 0160).
 * Runtime: node
 * Governing contract: ADR 0159 (decision 3: backfills run as queue jobs); ADR 0160 (runtime SQL is parameterised).
 */

/**
 * Runs one statement, with `params` bound to its `?` placeholders, and returns its rows.
 *
 * @example
 * await query('select last_key from "database"."backfill_runs" where key = ?', ["orders.fill_totals"]);
 */
export type BackfillQuery = (
  sql: string,
  params?: readonly unknown[],
) => Promise<readonly Record<string, unknown>[]>;
