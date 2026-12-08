/**
 * Stackra file contract:
 * Purpose: unit tests of `StoreInviteStep`: twelve steps, as the snake_case codes the connection UI part in
 *          `@stackra/ui` keys its words by.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231 (snake_case codes); STA-3666.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { StoreInviteStep } from "#core/enums/store-invite-step.enum";

describe("StoreInviteStep", () => {
  it("uses twelve snake_case codes", () => {
    expect(Enum.values(StoreInviteStep)).toHaveLength(12);
    for (const code of Enum.values(StoreInviteStep)) expect(code).toMatch(/^[a-z]+(?:_[a-z]+)*$/);
  });
});
