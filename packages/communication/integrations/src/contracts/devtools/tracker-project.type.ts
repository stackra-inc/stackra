/**
 * Stackra file contract:
 * Purpose: `TrackerProject`, the container an issue tracker files issues in: a Linear team, a Jira project, a GitHub
 *          repository's issues.
 * Boundary: a type only. `key` is the prefix of its issue keys (`STA`, `PROJ`) when the tracker has one.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */

/** A tracker project. */
export interface TrackerProject {
  /** The tracker's id of the project. */
  readonly id: string;

  /** The issue key prefix, e.g. `STA`; the id when the tracker has none. */
  readonly key: string;

  /** The display name. */
  readonly name: string;

  /** The project's web page. */
  readonly url?: string;
}
