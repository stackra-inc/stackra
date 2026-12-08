/**
 * Stackra file contract:
 * Purpose: `TrackedIssueDraft`, what creating an issue takes: the title and the optional description, state, labels,
 *          assignee, priority and parent.
 * Boundary: a type only. A state category is moved to the named state the Connection's settings map it to; labels the
 *           tracker does not know are created or refused, as the tracker does.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { TrackedIssueState } from "#contracts/devtools/tracked-issue-state.enum";

/** An issue to create. */
export interface TrackedIssueDraft {
  /** The issue's title. */
  readonly title: string;

  /** The description, in Markdown. */
  readonly description?: string;

  /** The state category; the tracker's default state when absent. */
  readonly state?: TrackedIssueState;

  /** The label names. */
  readonly labels?: readonly string[];

  /** The tracker's id of the assignee. */
  readonly assigneeId?: string;

  /** 0 none, 1 urgent, 2 high, 3 medium, 4 low. */
  readonly priority?: 0 | 1 | 2 | 3 | 4;

  /** The parent issue's key. */
  readonly parentKey?: string;
}
