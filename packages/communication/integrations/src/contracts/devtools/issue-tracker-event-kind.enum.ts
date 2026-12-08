/**
 * Stackra file contract:
 * Purpose: `IssueTrackerEventKind`, the kinds of webhook event an issue-tracker Connection normalises: an issue created,
 *          changed or removed, and a comment added.
 * Boundary: an `Enum.of` value plus the type of the same name. Other tracker events are answered `null` by
 *           `parseWebhook`.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import { Enum } from "@stackra/contracts";

/**
 * The issue-tracker event kinds.
 *
 * @example
 * if (event?.kind === IssueTrackerEventKind.IssueUpdated) await board.pull(event.issueKey);
 */
export const IssueTrackerEventKind = Enum.of({
  /** An issue was created. */
  IssueCreated: "issue_created",
  /** An issue's fields or state changed. */
  IssueUpdated: "issue_updated",
  /** An issue was deleted or archived. */
  IssueRemoved: "issue_removed",
  /** A comment was added to an issue. */
  CommentCreated: "comment_created",
});

/** One of the codes above. */
export type IssueTrackerEventKind = Enum.Value<typeof IssueTrackerEventKind>;
