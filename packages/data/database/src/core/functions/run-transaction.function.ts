/**
 * Stackra file contract:
 * Purpose: `runTransaction(em, work, options)`, how both `Database` drivers run `transaction`: the ORM transaction (a
 *          savepoint inside a running one, a new one with `requiresNew`) at the requested isolation level and
 *          read-only flag, with the transaction-local statement and lock timeouts set first, run again on a
 *          serialization failure or deadlock as many times as `retry` allows. A `requiresNew` transaction opened inside
 *          a running one carries that one's row-security settings (`app.*`: scope, tenant, owner, workspace).
 * Boundary: internal to `PostgresDatabaseDriver` and `MemoryDatabaseDriver`, so the two stay the same. `isolation`,
 *           `readOnly` and `retry` need a transaction this call starts: inside a running one, a savepoint cannot change
 *           them and a retry of only the savepoint would run against an aborted transaction, so they are refused. A
 *           retry runs the whole `work` again in a fresh transaction; the failed attempt's entity-manager fork is
 *           dropped by the ORM. Any other error, or the last attempt's, leaves unchanged (`translateDbError` maps it
 *           at the action boundary). A `requiresNew` transaction runs on another connection, which has none of the
 *           caller's transaction-local settings, so they are read before it opens and replayed first inside it: its
 *           rows land in the caller's scope and tenant and commit even if the caller rolls back (STA-2565). Each
 *           attempt of a transaction on a connection of its own waits for its place in the pool's `ConnectionGate`
 *           (`holdConnection`), so a call that holds one connection always gets its next (STA-1716). On a database that
 *           serves one session (`sharesSession`: the local `stackra dev` run on PGlite), a `requiresNew` inside a running
 *           transaction runs as a savepoint of it instead (`runInSharedSession`), with no isolation, read-only, retry
 *           or timeouts of its own, since a second session there would wait on the first forever (STA-3793).
 * Runtime: node
 * Governing contract: ADR 0136 (decision 2); data-layer gap mo6 (P1 part, stackra-279); ADR 0327 (decisions 3 and 5);
 *                     ADR 0473 (the 2026-11-26 note: the gate); STA-3793 (one session in a dev run on PGlite).
 */
import { setTimeout as sleep } from "node:timers/promises";

import { TransactionPropagation } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";

import { TRANSACTION_RETRY } from "#core/constants/transaction-retry.constant";
import { holdConnection } from "#core/functions/hold-connection.function";
import { readRowSecuritySettings } from "#core/functions/read-row-security-settings.function";
import { replayRowSecuritySettings } from "#core/functions/replay-row-security-settings.function";
import { retryDelay } from "#core/functions/retry-delay.function";
import { runInSharedSession } from "#core/functions/run-in-shared-session.function";
import { sharesSession } from "#core/functions/shares-session.function";
import { sqlStateOf } from "#core/functions/sql-state-of.function";
import { timeoutMilliseconds } from "#core/functions/timeout-milliseconds.function";
import type { TransactionOptions } from "#core/types/transaction-options.type";

/**
 * Runs `work` in a transaction of `em` by `options`.
 *
 * @throws TypeError when `isolation`, `readOnly` or `retry` is asked inside a running transaction without
 *         `requiresNew`, or `retry` is not a whole number from 0 to 10.
 * @throws RangeError when a timeout is not a finite, non-negative length.
 * @example
 * return runTransaction(this.em(), work, { isolation: Isolation.Serializable, retry: 3 });
 */
export async function runTransaction<T>(
  em: EntityManager,
  work: () => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  const { requiresNew, timeout, lockTimeout, isolation, readOnly, retry = 0 } = options;
  // One session (a dev run on PGlite, STA-3793): a savepoint of the running transaction, never a second connection.
  if (requiresNew === true && sharesSession(em)) return runInSharedSession(em, () => work());
  if (!Number.isInteger(retry) || retry < 0 || retry > TRANSACTION_RETRY.max)
    throw new TypeError(
      `retry takes a whole number from 0 to ${TRANSACTION_RETRY.max}, got ${retry}`,
    );
  const starts = requiresNew === true || !em.isInTransaction();
  if (!starts && (isolation !== undefined || readOnly === true || retry > 0))
    throw new TypeError(
      "isolation, readOnly and retry apply to a transaction the call starts: inside a running one pass requiresNew",
    );
  // the timeouts are checked once, before the first attempt opens anything
  const locals: string[] = [];
  if (timeout !== undefined)
    locals.push(`set local statement_timeout = ${timeoutMilliseconds(timeout)}`);
  if (lockTimeout !== undefined)
    locals.push(`set local lock_timeout = ${timeoutMilliseconds(lockTimeout)}`);
  // a new transaction gets another connection: carry the caller's scope and tenant into it (none outside one)
  const settings = requiresNew === true ? await readRowSecuritySettings(em) : [];
  for (let attempt = 0; ; attempt += 1) {
    try {
      // a transaction on a connection of its own waits for its place in the pool's gate first (STA-1716)
      return await holdConnection(
        em,
        () =>
          em.transactional(
            async (trx) => {
              await replayRowSecuritySettings(settings, (sql, params) => trx.execute(sql, params));
              // raw-sql: transaction-local timeouts, each a whole number of milliseconds from the caller's Duration
              for (const statement of locals) await trx.execute(statement);
              return work();
            },
            {
              ...(requiresNew === true ? { propagation: TransactionPropagation.REQUIRES_NEW } : {}),
              ...(isolation === undefined ? {} : { isolationLevel: isolation }),
              ...(readOnly === true ? { readOnly: true } : {}),
            },
          ),
        requiresNew === true,
      );
    } catch (error) {
      const state = sqlStateOf(error);
      if (attempt >= retry || state === undefined || !TRANSACTION_RETRY.states.has(state))
        throw error;
      await sleep(retryDelay(attempt));
    }
  }
}
