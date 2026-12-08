/**
 * Stackra file contract:
 * Purpose: unit tests of `StoreAccountStatus`: the four states in order, as the snake_case codes the connection UI part
 *          in `@stackra/ui` uses.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231 (snake_case codes); STA-3666.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { StoreAccountStatus } from "#core/enums/store-account-status.enum";

describe("StoreAccountStatus", () => {
  it("lists the four states in order", () => {
    expect(Enum.values(StoreAccountStatus)).toEqual([
      "not_connected",
      "invited",
      "verified",
      "revoked",
    ]);
  });
});
