/**
 * Stackra file contract:
 * Purpose: unit test of `SourceControlEventKind`: exactly the four source-control webhook kinds a sync reacts to, in order, all snake_case.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231 (snake_case codes); STA-3551.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { SourceControlEventKind } from "#contracts/devtools/source-control-event-kind.enum";

describe("SourceControlEventKind", () => {
  it("has exactly the four source-control webhook kinds a sync reacts to", () => {
    expect(Enum.values(SourceControlEventKind)).toEqual([
      "push",
      "pull_request",
      "comment",
      "check",
    ]);
  });
});
