/**
 * Stackra file contract:
 * Purpose: `TrackedIssueQuery`, which issues `listIssues` returns: a project, state categories, a label, issues changed
 *          since a time (for an incremental sync), and the page cursor.
 * Boundary: a type only. Every field narrows; an empty query lists every issue the account can see.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { TrackedIssueState } from "#contracts/devtools/tracked-issue-state.enum";

/** A filter of tracked issues. */
export interface TrackedIssueQuery {
  /** Only this project's (team's) issues. */
  readonly project?: string;

  /** Only issues in these categories. */
  readonly states?: readonly TrackedIssueState[];

  /** Only issues with this label. */
  readonly label?: string;

  /** Only issues changed after this time: an incremental sync passes its last high-water mark. */
  readonly updatedSince?: Date;

  /** The page cursor. */
  readonly cursor?: string;
}
