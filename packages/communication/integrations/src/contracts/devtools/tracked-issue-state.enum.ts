/**
 * Stackra file contract:
 * Purpose: `TrackedIssueState`, the category of an issue tracker's workflow state (Linear, Jira, GitHub Issues), so a
 *          board can group and sync issues without knowing each team's own state names.
 * Boundary: an `Enum.of` value plus the type of the same name. A tracker's workflow has many named states; its
 *           Connection maps each onto one of these six categories and keeps the tracker's name in `stateName`.
 *           Which named state a category moves an issue to is the Connection's setting (per team, per project).
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import { Enum } from "@stackra/contracts";

/**
 * The issue state categories.
 *
 * @example
 * await tracker.updateIssue("STA-12", { state: TrackedIssueState.InReview });
 */
export const TrackedIssueState = Enum.of({
  /** Captured, not planned yet. */
  Backlog: "backlog",
  /** Planned, not started. */
  Todo: "todo",
  /** Being worked on. */
  InProgress: "in_progress",
  /** Waiting for review. */
  InReview: "in_review",
  /** Finished. */
  Done: "done",
  /** Dropped or a duplicate. */
  Canceled: "canceled",
});

/** One of the codes above. */
export type TrackedIssueState = Enum.Value<typeof TrackedIssueState>;
