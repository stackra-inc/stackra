/**
 * Stackra file contract:
 * Purpose: `TransactionTimeoutsSubscriber`, how the Hyperdrive database applies `database.timeouts`: the moment a
 *          top-level transaction starts (an explicit one, a `requiresNew` one, or the ORM's own flush transaction) it
 *          sets `statement_timeout`, `lock_timeout` and `idle_in_transaction_session_timeout` for that transaction
 *          only, with `set_config(..., true)`.
 * Boundary: transaction-local by construction, because Hyperdrive (like any transaction pool) hands the next transaction
 *           a connection another tenant's work may have used, and a session setting would leak there (ADR 0542
 *           decision 3). A savepoint inherits its transaction's values, so it is skipped; a caller's own `timeout` or
 *           `lockTimeout` (`runTransaction`) is set after this and wins. A statement run outside any transaction
 *           (autocommit) gets the origin role's defaults, which the database roles set (Runway's roles SQL); it opens
 *           no transaction here to set them, so a plain read stays one round trip. The values are whole milliseconds
 *           (`timeoutMilliseconds`), computed once from config and passed as `?` values, which MikroORM quotes into
 *           the statement as literals; no caller text ever reaches it.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3); ADR 0159 (decision 3: statement and lock timeouts); ADR 0327.
 */
import type { EventSubscriber, TransactionEventArgs } from "@mikro-orm/core";

import { timeoutMilliseconds } from "#core/functions/timeout-milliseconds.function";
import type { SessionTimeouts } from "#core/types/session-timeouts.type";

/** The statement that sets the three timeouts for the running transaction only. */
const SET_LOCAL_TIMEOUTS =
  "select set_config('statement_timeout', ?, true), set_config('lock_timeout', ?, true), set_config('idle_in_transaction_session_timeout', ?, true)";

/**
 * Sets the transaction-local timeouts at the start of every top-level transaction.
 *
 * @example
 * subscribers: [new TransactionTimeoutsSubscriber(config.timeouts)]
 */
export class TransactionTimeoutsSubscriber implements EventSubscriber {
  /** The three values, in milliseconds, as `set_config` takes them. */
  private readonly values: readonly [string, string, string];

  /**
   * @param timeouts - `database.timeouts`.
   * @throws RangeError when a timeout is not a finite, non-negative length.
   */
  constructor(timeouts: SessionTimeouts) {
    this.values = [
      String(timeoutMilliseconds(timeouts.statement)),
      String(timeoutMilliseconds(timeouts.lock)),
      String(timeoutMilliseconds(timeouts.idleInTransaction)),
    ];
  }

  /** Sets the timeouts inside a top-level transaction that just started; a savepoint keeps its transaction's. */
  async afterTransactionStart(args: TransactionEventArgs): Promise<void> {
    const transaction = args.transaction;
    if (transaction === undefined || transaction.savepointName !== undefined) return;
    // raw-sql: transaction-local timeouts, so a pooled connection never carries them into another transaction
    await args.em
      .getConnection("write")
      .execute(SET_LOCAL_TIMEOUTS, [...this.values], "run", transaction);
  }
}
