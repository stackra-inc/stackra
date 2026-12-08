/**
 * Stackra file contract:
 * Purpose: unit test of `TrackedIssueState`: exactly the six state categories every tracker's workflow maps onto, in order, all snake_case.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231 (snake_case codes); STA-3551.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { TrackedIssueState } from "#contracts/devtools/tracked-issue-state.enum";

describe("TrackedIssueState", () => {
  it("has exactly the six state categories every tracker's workflow maps onto", () => {
    expect(Enum.values(TrackedIssueState)).toEqual([
      "backlog",
      "todo",
      "in_progress",
      "in_review",
      "done",
      "canceled",
    ]);
  });
});
