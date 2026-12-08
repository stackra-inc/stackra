/**
 * Stackra file contract:
 * Purpose: `PullRequestDraft`, what opening a pull request takes: the title, body, head and base branches, and whether it
 *          opens as a draft.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */

/** A pull request to open. */
export interface PullRequestDraft {
  /** The pull request's title. */
  readonly title: string;

  /** The description, in the host's Markdown. */
  readonly body: string;

  /** The branch with the changes. */
  readonly head: string;

  /** The branch it merges into; the repository's default branch when absent. */
  readonly base?: string;

  /** Open it as a draft. */
  readonly draft?: boolean;
}
