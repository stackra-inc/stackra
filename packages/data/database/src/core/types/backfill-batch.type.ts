/**
 * Stackra file contract:
 * Purpose: `BackfillBatch`, what a backfill's `apply(batch)` receives: the keys of the batch's rows, a predicate that
 *          selects exactly them with the values it binds, and the batch transaction's query function.
 * Boundary: a type only. `execute` runs inside the batch's transaction, which also moves the ledger's cursor, so a
 *           batch commits whole or not at all. Values travel as bind parameters: `where` holds one `?` placeholder,
 *           which `params` (`[keys]`) fills, and an `apply` passes every value of its own to `execute` the same way,
 *           never in the SQL text (ADR 0160).
 * Runtime: node
 * Governing contract: ADR 0159 (decision 3: backfills run as queue jobs); ADR 0160 (runtime SQL is parameterised).
 */
import type { BackfillQuery } from "#core/types/backfill-query.type";

/** One batch of a backfill. */
export interface BackfillBatch {
  /** The keyset values of the batch's rows, in order. */
  readonly keys: readonly unknown[];

  /**
   * SQL selecting exactly the batch's rows, the quoted keyset column and one placeholder (`"id" in (?)`), fixed by the
   * declaration; `params` fills it. Or name the column yourself: `execute("update … where id in (?)", [batch.keys])`.
   */
  readonly where: string;

  /** The values of `where`'s placeholder, in order: `[keys]`. */
  readonly params: readonly unknown[];

  /** Runs one statement in the batch's transaction, its values bound to its `?` placeholders, and returns its rows. */
  readonly execute: BackfillQuery;
}
