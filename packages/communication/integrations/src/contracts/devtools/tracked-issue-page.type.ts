/**
 * Stackra file contract:
 * Purpose: `TrackedIssuePage`, one page of tracked issues, with the cursor of the next page.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { TrackedIssue } from "#contracts/devtools/tracked-issue.type";

/** A page of tracked issues. */
export interface TrackedIssuePage {
  /** The issues, most recently updated first. */
  readonly issues: readonly TrackedIssue[];

  /** The cursor of the next page; undefined on the last. */
  readonly next?: string;
}
