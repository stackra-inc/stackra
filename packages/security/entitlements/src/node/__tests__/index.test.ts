/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./node` entry: it exports exactly the `postgres` `MeterTotals` driver, its
 *          migration and its `usage.recorded` listener.
 * Boundary: test only; imports the stand-in barrel through its `#node` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0294 (decision 15); STA-3542.
 */
import { describe, expect, it } from "@stackra/testing";

import * as node from "#node/index";

describe("@stackra/entitlements/node", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(node).sort()).toEqual([
      "CreateMeterTotalsMigration",
      "PostgresMeterTotalsDriver",
      "RollUpMeterTotalOnUsageRecordedListener",
    ]);
  });
});
