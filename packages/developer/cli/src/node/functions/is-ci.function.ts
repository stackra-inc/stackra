/**
 * Stackra file contract:
 * Purpose: `isCi(env)`, whether this run is a CI job: any of `CI_VARIABLES` (the variable each common CI service sets,
 *          `TF_BUILD` for Azure Pipelines and `JENKINS_URL` for Jenkins among them, plus `STACKRA_CI`) is set.
 *          `stackra check` fails closed when it is true.
 * Boundary: pure over `env`. Any non-empty value counts, `CI=false` included: a check run that is unsure takes the
 *           strict side. Nothing turns CI off once a variable says so.
 * Runtime: node
 * Governing contract: the CI/CD inventory of 2026-12-04 (section 5, item 1: fail closed in CI); front-door review of
 *                     2026-12-04 (L1).
 */
import { CI_VARIABLES } from "#node/constants/ci-variables.constant";

/**
 * True when `env` belongs to a CI job.
 *
 * @param env - the environment to read (default: this process's).
 * @example
 * isCi({ TF_BUILD: "True" }); // true: Azure Pipelines sets no CI variable
 * isCi({}); // false
 */
export function isCi(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return CI_VARIABLES.some((name) => (env[name] ?? "") !== "");
}
