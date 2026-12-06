/**
 * Stackra file contract:
 * Purpose: `DeployStep`, one command a provider's plan runs: the program, its arguments, the folder it runs in and the
 *          job variables it gets by reference.
 * Boundary: type only; a plan is a list of these, printed for review before `apply` runs the same list. No secret is
 *           ever an argument: credentials come from the job's environment (OIDC, the CLI's own login).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decisions 3 and 6: plan before apply, the same in CI and a terminal).
 */

/** One command a provider's plan runs. */
export interface DeployStep {
  /** The program (`git`, `eas`). */
  readonly command: string;

  /** The arguments passed to the program. */
  readonly args: readonly string[];

  /** The folder it runs in, relative to the repository root; the root when absent. */
  readonly cwd?: string;

  /**
   * Variables the command gets on top of the job's environment, each a `$NAME` reference to a job variable (the
   * Workers migrate step's `DATABASE_DIRECT_URL: $STACKRA_DIRECT_DATABASE_URL`), never a value: the provider resolves
   * them when it runs the step (ADR 0173, ADR 0542).
   */
  readonly env?: Readonly<Record<string, string>>;
}
