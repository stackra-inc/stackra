/**
 * Stackra file contract:
 * Purpose: `SourceCommitRequest`, a commit a Connection writes on a branch through the host's API (no local clone): the
 *          branch, the message, the files, and the head the caller expects, so a concurrent push is not overwritten.
 * Boundary: a type only. With `expectedHeadSha`, the host refuses the commit when the branch moved (a conflict, never a
 *           force-push); without it, the commit goes on the current head. A branch that does not exist is created
 *           from `createFrom` (a sha or a branch), or refused when that is absent.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { SourceFileChange } from "#contracts/devtools/source-file-change.type";

/** A commit to write. */
export interface SourceCommitRequest {
  /** The branch the commit goes on. */
  readonly branch: string;

  /** The commit message. */
  readonly message: string;

  /** The files it writes or deletes. */
  readonly files: readonly SourceFileChange[];

  /** The head the caller last saw; the commit is refused when the branch has moved. */
  readonly expectedHeadSha?: string;

  /** Where to create `branch` from when it does not exist yet: a sha or a branch name. */
  readonly createFrom?: string;
}
