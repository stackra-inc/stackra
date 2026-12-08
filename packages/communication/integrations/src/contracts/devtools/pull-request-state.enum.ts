/**
 * Stackra file contract:
 * Purpose: `PullRequestState`, where a pull request (GitHub), merge request (GitLab) or pull request (Bitbucket) stands,
 *          in one vocabulary whatever the provider calls it.
 * Boundary: an `Enum.of` value plus the type of the same name. A provider's own states map onto these four in its
 *           Connection; the raw state is not kept here.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import { Enum } from "@stackra/contracts";

/**
 * The pull request states.
 *
 * @example
 * const open = await scm.listPullRequests("acme/site", { state: PullRequestState.Open });
 */
export const PullRequestState = Enum.of({
  /** Open for review. */
  Open: "open",
  /** Open but marked as a draft, not ready for review. */
  Draft: "draft",
  /** Merged into its base branch. */
  Merged: "merged",
  /** Closed without merging. */
  Closed: "closed",
});

/** One of the codes above. */
export type PullRequestState = Enum.Value<typeof PullRequestState>;
