/**
 * Stackra file contract:
 * Purpose: `CiWorkflowState`, where one generated CI file stands after `writeCiWorkflows`: up to date, written, stale (a
 *          check run found it differs), hand-written (the file at its path has no generated marker, so Runway never
 *          touches it), hand-written-gate (such a file that still defines the `Quality Gate` job: an error unless the
 *          app ejects, so removing the marker cannot take the gate out of the drift check), gate-elsewhere (the file is
 *          missing but another workflow defines the gate, so nothing is written), or the runway's `ci` block is invalid
 *          and nothing was rendered.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */

/** One CI file's state. */
export type CiWorkflowState = {
  /** The repository-relative path (`.github/workflows/ci.yml`), or `runway.yaml` for an invalid `ci` block. */
  readonly file: string;

  /** What `writeCiWorkflows` found or did. */
  readonly status:
    | "current"
    | "written"
    | "stale"
    | "hand-written"
    | "hand-written-gate"
    | "gate-elsewhere"
    | "invalid";

  /** Why, for `invalid` (the runway error); the workflow that holds the gate, for `gate-elsewhere`; absent otherwise. */
  readonly message?: string | undefined;
};
