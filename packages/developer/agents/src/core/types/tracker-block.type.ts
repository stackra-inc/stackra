/**
 * Stackra file contract:
 * Purpose: `TrackerBlock`, the `tracker:` block of `.agents/agents.yaml`: which tracker names the issues, so the
 *          issue-key scheme of branches, spec folders and `Refs:` trailers can be derived from it.
 * Boundary: type only; the gate and the trace read keys offline and never call the tracker.
 * Runtime: isomorphic
 * Governing contract: ADR 0065 (decision 5, branch names); STA-2941 (ported from Figentra Flow 0.11.0's tracker port).
 */

/** A Linear team, GitHub issues or a Jira project, with the branch prefixes in use. */
export type TrackerBlock = {
  /** The tracker that names the issues. */
  readonly kind: "linear" | "github-issues" | "jira";

  /** A Linear team key (`STA`), for `linear`. */
  readonly team?: string | undefined;

  /** A Jira project key, for `jira`. */
  readonly project?: string | undefined;

  /** The branch prefix agents use (`figentra` → `figentra/sta-12-slug`). */
  readonly branchPrefix?: string | undefined;

  /** Other accepted prefixes (`delegate`). */
  readonly otherBranchPrefixes?: readonly string[] | undefined;
};
