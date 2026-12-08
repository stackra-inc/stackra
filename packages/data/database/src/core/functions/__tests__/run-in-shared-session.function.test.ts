/**
 * Stackra file contract:
 * Purpose: unit tests of the one-session path of a dev run on PGlite (STA-3793): `sharesSession` answers only inside a
 *          transaction of a database in `SHARED_SESSIONS`; `runInSharedSession` runs the work in a savepoint
 *          (`NESTED`) of the running transaction, puts back every `app.*` setting the work changed or added, rethrows
 *          the work's own error even when the put-back fails; and `runTransaction` with `requiresNew` takes that path
 *          only for a shared-session database inside a transaction, never asking the pool's gate, while every other
 *          database keeps its own `REQUIRES_NEW` transaction.
 * Boundary: test only; a recording entity manager stands in for MikroORM, so no database runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0136 (decision 2); ADR 0542 (decision 3); STA-3793.
 */
import { TransactionPropagation } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CONNECTION_GATES } from "#core/constants/connection-gates.constant";
import { SHARED_SESSIONS } from "#core/constants/shared-sessions.constant";
import { runInSharedSession } from "#core/functions/run-in-shared-session.function";
import { runTransaction } from "#core/functions/run-transaction.function";
import { sharesSession } from "#core/functions/shares-session.function";
import { ConnectionGate } from "#core/values/connection-gate.value";

/** A row of the settings read, as Postgres answers it. */
type Row = { readonly name: string; readonly setting: string };

/**
 * A recording entity manager inside (or outside) a transaction. Each settings read answers the next of `reads`; a
 * `set_config` statement is recorded with its parameters.
 */
function fakeEm(options: { inTransaction: boolean; shared: boolean; reads?: Row[][] }) {
  const driver = {};
  if (options.shared) SHARED_SESSIONS.add(driver);
  const reads = [...(options.reads ?? [])];
  const sets: unknown[][] = [];
  const em = {
    getDriver: vi.fn(() => driver),
    execute: vi.fn(async (sql: string, params: unknown[] = []) => {
      if (sql.includes("current_setting(name, true)")) return reads.shift() ?? [];
      if (sql.includes("set_config")) sets.push(params);
      return [];
    }),
    isInTransaction: vi.fn(() => options.inTransaction),
    transactional: vi.fn(
      async (work: (trx: unknown) => Promise<unknown>, _options?: unknown): Promise<unknown> =>
        work(em),
    ),
  };
  return { em, driver, sets };
}

describe("sharesSession", () => {
  it("answers only inside a transaction of a shared-session database", () => {
    expect(sharesSession(fakeEm({ inTransaction: true, shared: true }).em as never)).toBe(true);
    expect(sharesSession(fakeEm({ inTransaction: false, shared: true }).em as never)).toBe(false);
    expect(sharesSession(fakeEm({ inTransaction: true, shared: false }).em as never)).toBe(false);
  });

  it("answers false for an entity manager with no driver (a test double)", () => {
    expect(sharesSession({ isInTransaction: () => true } as unknown as EntityManager)).toBe(false);
  });
});

describe("runInSharedSession", () => {
  it("runs the work in a savepoint and puts back the settings it changed or added", async () => {
    const { em, sets } = fakeEm({
      inTransaction: true,
      shared: true,
      reads: [
        // before: the caller's tenant
        [{ name: "app.tenant_id", setting: "scp_caller" }],
        // after: the work's own tenant, and a scope it set
        [
          { name: "app.tenant_id", setting: "-" },
          { name: "app.scope_id", setting: "scp_work" },
        ],
      ],
    });
    const answer = await runInSharedSession(em as unknown as EntityManager, async (trx) => {
      expect(trx).toBe(em);
      return "done";
    });
    expect(answer).toBe("done");
    expect(em.transactional.mock.calls[0]?.[1]).toEqual({
      propagation: TransactionPropagation.NESTED,
    });
    expect(sets).toEqual([["app.tenant_id", "scp_caller", "app.scope_id", ""]]);
  });

  it("writes nothing back when the work changed no setting", async () => {
    const same = [{ name: "app.tenant_id", setting: "scp_caller" }];
    const { em, sets } = fakeEm({ inTransaction: true, shared: true, reads: [same, same] });
    await runInSharedSession(em as unknown as EntityManager, async () => undefined);
    expect(sets).toEqual([]);
  });

  it("rethrows the work's own error, even when putting the settings back fails", async () => {
    const { em } = fakeEm({ inTransaction: true, shared: true });
    let reads = 0;
    em.execute.mockImplementation(async (sql: string) => {
      if (!sql.includes("current_setting(name, true)")) return [];
      reads += 1;
      if (reads > 1) throw new Error("current transaction is aborted");
      return [];
    });
    await expect(
      runInSharedSession(em as unknown as EntityManager, async () => {
        throw new Error("the work failed");
      }),
    ).rejects.toThrow("the work failed");
  });
});

describe("runTransaction with requiresNew on one session", () => {
  it("runs a savepoint of the running transaction and never waits on the gate", async () => {
    const { em, driver } = fakeEm({ inTransaction: true, shared: true });
    const gate = new ConnectionGate(1, 1);
    const hold = vi.spyOn(gate, "hold");
    CONNECTION_GATES.set(driver, gate);
    await runTransaction(em as unknown as EntityManager, async () => 1, { requiresNew: true });
    expect(em.transactional.mock.calls[0]?.[1]).toEqual({
      propagation: TransactionPropagation.NESTED,
    });
    expect(hold).not.toHaveBeenCalled();
  });

  it("keeps its own transaction outside a running one, and on every other database", async () => {
    for (const { inTransaction, shared } of [
      { inTransaction: false, shared: true },
      { inTransaction: true, shared: false },
    ]) {
      const { em } = fakeEm({ inTransaction, shared });
      // oxlint-disable-next-line no-await-in-loop -- reason: two cases run one after the other on their own fakes
      await runTransaction(em as unknown as EntityManager, async () => 1, { requiresNew: true });
      expect(em.transactional.mock.calls[0]?.[1]).toEqual({
        propagation: TransactionPropagation.REQUIRES_NEW,
      });
    }
  });
});
