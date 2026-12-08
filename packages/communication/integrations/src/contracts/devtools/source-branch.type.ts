/**
 * Stackra file contract:
 * Purpose: `SourceBranch`, one branch of a repository: its name, the commit at its head and whether the host protects it.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */

/** A branch of a repository. */
export interface SourceBranch {
  /** The branch name, without `refs/heads/`. */
  readonly name: string;

  /** The commit at its head. */
  readonly headSha: string;

  /** Whether the host's branch protection applies to it. */
  readonly protected: boolean;
}
