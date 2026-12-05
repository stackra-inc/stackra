/**
 * Stackra file contract:
 * Purpose: `CiWorkflowState`, where one generated CI file stands after `writeCiWorkflows`: up to date, written, stale (a
 *          check run found it differs), hand-written (the file at its path has no generated marker, so Runway never
 *          touches it), or the runway's `ci` block is invalid and nothing was rendered.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */

/** One CI file's state. */
export type CiWorkflowState = {
  /** The repository-relative path (`.github/workflows/ci.yml`), or `runway.yaml` for an invalid `ci` block. */
  readonly file: string;

  /** What `writeCiWorkflows` found or did. */
  readonly status: "current" | "written" | "stale" | "hand-written" | "invalid";

  /** Why, for `invalid` (the runway error); absent otherwise. */
  readonly message?: string | undefined;
};
