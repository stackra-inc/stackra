/**
 * Stackra file contract:
 * Purpose: `CI_VARIABLES`, the environment variables that mark a CI job, one per common CI service: `CI` (GitHub
 *          Actions, GitLab, CircleCI, Buildkite, Travis and most others), `GITHUB_ACTIONS`, `GITLAB_CI`, `BUILDKITE`,
 *          `CIRCLECI`, `TF_BUILD` (Azure Pipelines), `JENKINS_URL` (Jenkins), `TEAMCITY_VERSION`,
 *          `BITBUCKET_BUILD_NUMBER`, `CODEBUILD_BUILD_ID` (AWS CodeBuild), `DRONE`, `WOODPECKER`, `SEMAPHORE`,
 *          `APPVEYOR`, and `STACKRA_CI` for a runner none of these names.
 * Boundary: data only; `isCi` reads it, and tests clear every name so they never depend on where they run.
 * Runtime: node
 * Governing contract: the CI/CD inventory of 2026-12-04 (section 5, item 1: fail closed in CI); front-door review of
 *                     2026-12-04 (L1).
 */

/** The variables that mark a CI job, one per service (and `STACKRA_CI` for any other); tests clear them all. */
export const CI_VARIABLES = [
  "CI",
  "STACKRA_CI",
  "GITHUB_ACTIONS",
  "GITLAB_CI",
  "BUILDKITE",
  "CIRCLECI",
  "TF_BUILD",
  "JENKINS_URL",
  "TEAMCITY_VERSION",
  "BITBUCKET_BUILD_NUMBER",
  "CODEBUILD_BUILD_ID",
  "DRONE",
  "WOODPECKER",
  "SEMAPHORE",
  "APPVEYOR",
] as const;
