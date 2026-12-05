/**
 * Stackra file contract:
 * Purpose: `CiSetupStep`, one step a root runway adds to the generated gate job (`ci.setup`), between the toolchain and
 *          the install: a registry login, for instance.
 * Boundary: type only; `ciPlanOf` builds it from the checked `ci` block.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */

/** One setup step. */
export type CiSetupStep = {
  /** The step's name in the run log. */
  readonly name: string;

  /** The action it runs: `./.github/actions/<name>` or `<owner>/<repo>@<commit SHA>`. */
  readonly uses: string;

  /** Whether it needs the job's OIDC token (`id-token: write`). */
  readonly idToken: boolean;
};
