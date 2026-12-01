/**
 * Stackra file contract:
 * Purpose: unit tests of `holdConnection`: an entity manager with no `getDriver` (a test double) runs its work at
 *          once, as a database with no gate does; a driver with no gate runs at once; a gated driver waits for the
 *          gate on a top-level or `requiresNew` transaction and skips it for a savepoint (STA-2951, STA-1716).
 * Boundary: test only; plain objects stand in for MikroORM's entity manager and driver, so no database runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0473 (the 2026-11-26 note: the gate); ADR 0136 (decision 2); STA-1716; STA-2951.
 */
import type { EntityManager } from "@mikro-orm/postgresql";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CONNECTION_GATES } from "#core/constants/connection-gates.constant";
import { holdConnection } from "#core/functions/hold-connection.function";
import type { ConnectionGate } from "#core/values/connection-gate.value";

/** A gate that records each hold and runs the work. */
function recordingGate() {
  const hold = vi.fn(async (work: () => Promise<unknown>) => work());
  return { gate: { hold } as unknown as ConnectionGate, hold };
}

describe(holdConnection, () => {
  it("runs the work at once for an entity manager with no getDriver", async () => {
    const em = { isInTransaction: () => false } as unknown as EntityManager;
    expect(await holdConnection(em, async () => "done", true)).toBe("done");
  });

  it("runs the work at once for a driver with no gate", async () => {
    const em = { getDriver: () => ({}), isInTransaction: () => false } as unknown as EntityManager;
    expect(await holdConnection(em, async () => 3)).toBe(3);
  });

  it("waits for the gate on a top-level or requiresNew transaction, not on a savepoint", async () => {
    const driver = {};
    const { gate, hold } = recordingGate();
    CONNECTION_GATES.set(driver, gate);
    try {
      const outside = { getDriver: () => driver, isInTransaction: () => false };
      const inside = { getDriver: () => driver, isInTransaction: () => true };
      expect(await holdConnection(outside as unknown as EntityManager, async () => 1)).toBe(1);
      expect(await holdConnection(inside as unknown as EntityManager, async () => 2, true)).toBe(2);
      expect(hold).toHaveBeenCalledTimes(2);
      expect(await holdConnection(inside as unknown as EntityManager, async () => 3)).toBe(3);
      expect(hold).toHaveBeenCalledTimes(2);
    } finally {
      CONNECTION_GATES.delete(driver);
    }
  });
});
