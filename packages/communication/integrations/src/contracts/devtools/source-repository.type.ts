/**
 * Stackra file contract:
 * Purpose: `SourceRepository`, one repository on a source-control host (GitHub, GitLab, Bitbucket): its id, full name,
 *          default branch, visibility and web URL.
 * Boundary: a type only. `fullName` is the host's `owner/name` (a GitLab group path may hold more slashes); every
 *           `SourceControlConnector` call names a repository by it.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */

/** A source repository. */
export interface SourceRepository {
  /** The host's id of the repository. */
  readonly id: string;

  /** `owner/name`, the name every connector call uses. */
  readonly fullName: string;

  /** The default branch, e.g. `main`. */
  readonly defaultBranch: string;

  /** Whether only invited accounts can see it. */
  readonly private: boolean;

  /** Whether it is archived (read-only). */
  readonly archived?: boolean;

  /** The repository's web page. */
  readonly url: string;
}
