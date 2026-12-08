/**
 * Stackra file contract:
 * Purpose: unit test of `PullRequestState`: exactly the four pull request states a board shows, in order, all snake_case.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231 (snake_case codes); STA-3551.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { PullRequestState } from "#contracts/devtools/pull-request-state.enum";

describe("PullRequestState", () => {
  it("has exactly the four pull request states a board shows", () => {
    expect(Enum.values(PullRequestState)).toEqual(["open", "draft", "merged", "closed"]);
  });
});
