/**
 * Stackra file contract:
 * Purpose: `SourceCommitPage`, one page of a branch's history, newest first, with the cursor of the next page.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { SourceCommit } from "#contracts/devtools/source-commit.type";

/** A page of commits. */
export interface SourceCommitPage {
  /** The commits, newest first. */
  readonly commits: readonly SourceCommit[];

  /** The cursor of the next page; undefined on the last. */
  readonly next?: string;
}
