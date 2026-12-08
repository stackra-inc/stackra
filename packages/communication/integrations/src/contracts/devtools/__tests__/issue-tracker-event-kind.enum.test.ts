/**
 * Stackra file contract:
 * Purpose: unit test of `IssueTrackerEventKind`: exactly the four issue tracker webhook kinds a two-way sync reacts to, in order, all snake_case.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0231 (snake_case codes); STA-3551.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { IssueTrackerEventKind } from "#contracts/devtools/issue-tracker-event-kind.enum";

describe("IssueTrackerEventKind", () => {
  it("has exactly the four issue tracker webhook kinds a two-way sync reacts to", () => {
    expect(Enum.values(IssueTrackerEventKind)).toEqual([
      "issue_created",
      "issue_updated",
      "issue_removed",
      "comment_created",
    ]);
  });
});
