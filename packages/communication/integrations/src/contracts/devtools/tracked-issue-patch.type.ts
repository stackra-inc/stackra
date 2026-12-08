/**
 * Stackra file contract:
 * Purpose: `TrackedIssuePatch`, the fields `updateIssue` changes: any of a draft's fields; `null` clears an optional one.
 * Boundary: a type only. An absent field is left as it is; `assigneeId: null` unassigns, `parentKey: null` detaches.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { TrackedIssueState } from "#contracts/devtools/tracked-issue-state.enum";

/** Changes to an issue. */
export interface TrackedIssuePatch {
  /** The new title. */
  readonly title?: string;

  /** The new description; null clears it. */
  readonly description?: string | null;

  /** The new state category. */
  readonly state?: TrackedIssueState;

  /** The whole new label set. */
  readonly labels?: readonly string[];

  /** The new assignee's id; null unassigns. */
  readonly assigneeId?: string | null;

  /** The new priority. */
  readonly priority?: 0 | 1 | 2 | 3 | 4;

  /** The new parent's key; null detaches. */
  readonly parentKey?: string | null;
}
