/**
 * Stackra file contract:
 * Purpose: `SourceCommit`, one commit: its sha, message, author, parents and when it was committed.
 * Boundary: a type only. The author is the commit's author as the host links it; an unlinked author keeps the commit's
 *           name and email with the email as `login`.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { DevToolUser } from "#contracts/devtools/dev-tool-user.type";

/** A commit on the host. */
export interface SourceCommit {
  /** The full commit sha. */
  readonly sha: string;

  /** The whole commit message. */
  readonly message: string;

  /** Who wrote it. */
  readonly author: DevToolUser;

  /** The parent shas; two or more on a merge commit. */
  readonly parents: readonly string[];

  /** When it was committed. */
  readonly committedAt: Date;

  /** The commit's web page. */
  readonly url: string;
}
