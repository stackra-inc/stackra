/**
 * Stackra file contract:
 * Purpose: unit tests of `RoutedKyselyDriver`: a connection comes from the driver `current` answers at acquire time,
 *          every later step on it (begin, savepoint, commit, rollback, release) goes back to that driver even after
 *          `current` answers another, a released connection is forgotten, and `init`/`destroy` touch no invocation.
 * Boundary: test only; the invocation drivers are recording stand-ins, so no pg and no Kysely client runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 3).
 */
import { describe, expect, it } from "@stackra/testing";

import type { KyselyConnection } from "#worker/types/kysely-connection.type";
import type { KyselyDriver } from "#worker/types/kysely-driver.type";
import { RoutedKyselyDriver } from "#worker/values/routed-kysely-driver.value";

/** A stand-in invocation driver named `name` that records each step it is asked for. */
function recordingDriver(name: string): { driver: KyselyDriver; steps: string[] } {
  const steps: string[] = [];
  const connection = { name } as unknown as KyselyConnection;
  const record = async (step: string) => {
    steps.push(step);
  };
  const driver = {
    init: () => record("init"),
    acquireConnection: async () => {
      steps.push("acquire");
      return connection;
    },
    beginTransaction: () => record("begin"),
    commitTransaction: () => record("commit"),
    rollbackTransaction: () => record("rollback"),
    savepoint: (_connection: KyselyConnection, savepoint: string) =>
      record(`savepoint ${savepoint}`),
    rollbackToSavepoint: (_connection: KyselyConnection, savepoint: string) =>
      record(`rollback to ${savepoint}`),
    releaseSavepoint: (_connection: KyselyConnection, savepoint: string) =>
      record(`release ${savepoint}`),
    releaseConnection: () => record("release"),
    destroy: () => record("destroy"),
  } as unknown as KyselyDriver;
  return { driver, steps };
}

/** A compiler stand-in; the recording drivers never call it. */
const compile = (() => ({})) as never;

describe("RoutedKyselyDriver", () => {
  it("acquires from the current driver and sends every later step back to it", async () => {
    const first = recordingDriver("first");
    const second = recordingDriver("second");
    let current = first.driver;
    const routed = new RoutedKyselyDriver(() => current);
    const connection = await routed.acquireConnection();
    current = second.driver;
    await routed.beginTransaction(connection, {});
    await routed.savepoint(connection, "trx1", compile);
    await routed.rollbackToSavepoint(connection, "trx1", compile);
    await routed.releaseSavepoint(connection, "trx1", compile);
    await routed.commitTransaction(connection);
    await routed.releaseConnection(connection);
    expect(first.steps).toEqual([
      "acquire",
      "begin",
      "savepoint trx1",
      "rollback to trx1",
      "release trx1",
      "commit",
      "release",
    ]);
    expect(second.steps).toEqual([]);
  });

  it("forgets a released connection, so a later step on it is refused", async () => {
    const only = recordingDriver("only");
    const routed = new RoutedKyselyDriver(() => only.driver);
    const connection = await routed.acquireConnection();
    await routed.releaseConnection(connection);
    expect(() => routed.rollbackTransaction(connection)).toThrow(
      "used after its invocation released it",
    );
  });

  it("refuses to acquire when no invocation runs", async () => {
    const routed = new RoutedKyselyDriver(() => {
      throw new Error("outside an invocation");
    });
    await expect(routed.acquireConnection()).rejects.toThrow("outside an invocation");
  });

  it("opens and destroys nothing of an invocation", async () => {
    const only = recordingDriver("only");
    const routed = new RoutedKyselyDriver(() => only.driver);
    await routed.init();
    await routed.destroy();
    expect(only.steps).toEqual([]);
  });
});
