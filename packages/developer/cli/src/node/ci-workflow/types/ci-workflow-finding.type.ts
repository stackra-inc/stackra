/**
 * Stackra file contract:
 * Purpose: `CiWorkflowFinding`, one problem `ciWorkflowFindings` reports about the generated CI: the file, what is wrong
 *          with the fix, and whether it fails the check (a stale file, an invalid `ci` block, a hand-written file that
 *          still holds the gate) or only warns (another hand-written file, a gate kept in another workflow).
 * Boundary: type only; the `config` phase turns it into a `Finding`, `validate --repository` into a `DirFinding`.
 * Runtime: node
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */

/** One CI drift problem. */
export type CiWorkflowFinding = {
  /** The repository-relative file it is about. */
  readonly path: string;

  /**
   * The machine name of the problem: `ci-workflow-stale`, `ci-workflow-invalid`, `ci-workflow-hand-written-gate`
   * (errors), `ci-workflow-hand-written` or `ci-workflow-gate-elsewhere` (warnings).
   */
  readonly rule: string;

  /** What is wrong and how to fix it, one line. */
  readonly message: string;

  /** `error` fails the check; `warning` is reported only. */
  readonly severity: "error" | "warning";
};
