/**
 * Stackra file contract:
 * Purpose: `PullRequest`, one pull request (a GitLab merge request): its number, title, body, state, author, branches,
 *          head commit and web URL.
 * Boundary: a type only. `number` is the host's per-repository number (GitHub `#12`, GitLab `!12`).
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { DevToolUser } from "#contracts/devtools/dev-tool-user.type";
import type { PullRequestState } from "#contracts/devtools/pull-request-state.enum";

/** A pull request. */
export interface PullRequest {
  /** The per-repository number. */
  readonly number: number;

  /** The pull request's title. */
  readonly title: string;

  /** The description, in the host's Markdown. */
  readonly body: string;

  /** Where it stands. */
  readonly state: PullRequestState;

  /** Who opened it. */
  readonly author: DevToolUser;

  /** The branch with the changes. */
  readonly head: string;

  /** The branch it merges into. */
  readonly base: string;

  /** The commit at the head branch's tip. */
  readonly headSha: string;

  /** The pull request's web page. */
  readonly url: string;

  /** When it was opened. */
  readonly createdAt: Date;

  /** When it last changed. */
  readonly updatedAt: Date;

  /** When it was merged; absent unless `state` is merged. */
  readonly mergedAt?: Date;
}
