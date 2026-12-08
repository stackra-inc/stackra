/**
 * Stackra file contract:
 * Purpose: `PullRequestPage`, one page of a repository's pull requests, with the cursor of the next page.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { PullRequest } from "#contracts/devtools/pull-request.type";

/** A page of pull requests. */
export interface PullRequestPage {
  /** The pull requests, most recently updated first. */
  readonly pullRequests: readonly PullRequest[];

  /** The cursor of the next page; undefined on the last. */
  readonly next?: string;
}
