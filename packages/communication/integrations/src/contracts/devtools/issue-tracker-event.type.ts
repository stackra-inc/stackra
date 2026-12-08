/**
 * Stackra file contract:
 * Purpose: `IssueTrackerEvent`, an issue-tracker webhook call normalised: its kind, the delivery id (for dedupe), the
 *          issue key, and the actor and comment when there is one.
 * Boundary: a type only. The event carries the key, not the whole issue: a consumer reads the issue fresh with
 *           `getIssue`, so an out-of-order delivery never writes stale fields.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { DevToolUser } from "#contracts/devtools/dev-tool-user.type";
import type { IssueTrackerEventKind } from "#contracts/devtools/issue-tracker-event-kind.enum";

/** A normalised issue-tracker event. */
export interface IssueTrackerEvent {
  /** What happened: the event's kind. */
  readonly kind: IssueTrackerEventKind;

  /** The tracker's id of this delivery, for dedupe. */
  readonly deliveryId: string;

  /** The issue's key. */
  readonly issueKey: string;

  /** When the tracker says it happened. */
  readonly occurredAt: Date;

  /** Who caused it. */
  readonly actor?: DevToolUser;

  /** The comment's text, on `comment_created`. */
  readonly comment?: string;
}
