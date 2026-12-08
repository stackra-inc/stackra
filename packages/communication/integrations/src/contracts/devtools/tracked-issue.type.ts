/**
 * Stackra file contract:
 * Purpose: `TrackedIssue`, one issue in a tracker (Linear, Jira, GitHub Issues): its key, title, description, state
 *          category and the tracker's own state name, assignee, labels, priority, parent and web URL.
 * Boundary: a type only. `state` is the normalised category a board groups by; `stateName` is what the tracker shows.
 *           `priority` is 0 (none) to 4 (lowest) after Linear's scale, with 1 the most urgent; a Connection maps its
 *           tracker's scale onto it.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { DevToolUser } from "#contracts/devtools/dev-tool-user.type";
import type { TrackedIssueState } from "#contracts/devtools/tracked-issue-state.enum";

/** A tracked issue. */
export interface TrackedIssue {
  /** The tracker's id of the issue. */
  readonly id: string;

  /** The human key, e.g. `STA-12` or `#12`. */
  readonly key: string;

  /** The project (team) key it belongs to. */
  readonly project: string;

  /** The issue's title. */
  readonly title: string;

  /** The description, in the tracker's Markdown. */
  readonly description?: string;

  /** The state's category. */
  readonly state: TrackedIssueState;

  /** The tracker's own name of the state, e.g. `In Review`. */
  readonly stateName: string;

  /** Who it is assigned to. */
  readonly assignee?: DevToolUser;

  /** The label names. */
  readonly labels: readonly string[];

  /** 0 none, 1 urgent, 2 high, 3 medium, 4 low. */
  readonly priority?: 0 | 1 | 2 | 3 | 4;

  /** The parent issue's key. */
  readonly parentKey?: string;

  /** The issue's web page. */
  readonly url: string;

  /** When it was created. */
  readonly createdAt: Date;

  /** When it last changed. */
  readonly updatedAt: Date;
}
