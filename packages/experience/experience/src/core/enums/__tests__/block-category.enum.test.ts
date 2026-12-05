/**
 * Stackra file contract:
 * Purpose: unit tests of `BlockCategory`: the six palette groups, in palette order, as snake_case codes (`assistant`,
 *          the group of answer blocks that page builders do not offer, last).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0270 (decision 3); ADR 0231; ADR 0538 (decision 20).
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { BlockCategory } from "#core/enums/block-category.enum";

describe("BlockCategory", () => {
  it("lists the palette groups in order", () => {
    expect(Enum.values(BlockCategory)).toEqual([
      "layout",
      "content",
      "media",
      "marketing",
      "commerce",
      "assistant",
    ]);
    expect(BlockCategory.Marketing).toBe("marketing");
    expect(BlockCategory.Assistant).toBe("assistant");
  });
});
