/**
 * Stackra file contract:
 * Purpose: unit tests of `TransactionTimeoutsSubscriber`: a top-level transaction start runs one `set_config` statement
 *          with the three timeouts in whole milliseconds and `is_local` true, inside that transaction; a savepoint and
 *          an event with no transaction run nothing; a timeout that is not a length is refused when it is built.
 * Boundary: test only; the entity manager is a stand-in whose connection records `execute`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 3).
 */
import type { TransactionEventArgs } from "@mikro-orm/core";
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { TransactionTimeoutsSubscriber } from "#worker/orm/transaction-timeouts.subscriber";

/** The shipped `database.timeouts`. */
const TIMEOUTS = {
  statement: Duration.seconds(30),
  lock: Duration.seconds(10),
  idleInTransaction: Duration.minutes(1),
};

/** Event arguments of a transaction start whose connection records `execute`. */
function startOf(transaction: object | undefined) {
  const execute = vi.fn(async () => []);
  const args = {
    em: { getConnection: () => ({ execute }) },
    transaction,
  } as unknown as TransactionEventArgs;
  return { args, execute };
}

describe("TransactionTimeoutsSubscriber", () => {
  it("sets the three timeouts for the starting top-level transaction only", async () => {
    const transaction = { top: true };
    const { args, execute } = startOf(transaction);
    await new TransactionTimeoutsSubscriber(TIMEOUTS).afterTransactionStart(args);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(
      "select set_config('statement_timeout', ?, true), set_config('lock_timeout', ?, true), set_config('idle_in_transaction_session_timeout', ?, true)",
      ["30000", "10000", "60000"],
      "run",
      transaction,
    );
  });

  it("leaves a savepoint and a start with no transaction alone", async () => {
    const savepoint = startOf({ savepointName: "trx1" });
    const none = startOf(undefined);
    const subscriber = new TransactionTimeoutsSubscriber(TIMEOUTS);
    await subscriber.afterTransactionStart(savepoint.args);
    await subscriber.afterTransactionStart(none.args);
    expect(savepoint.execute).not.toHaveBeenCalled();
    expect(none.execute).not.toHaveBeenCalled();
  });

  it("refuses a timeout that is not a length when it is built, not when a transaction starts", () => {
    expect(
      () =>
        new TransactionTimeoutsSubscriber({ ...TIMEOUTS, lock: "forever" as unknown as Duration }),
    ).toThrow();
  });
});
