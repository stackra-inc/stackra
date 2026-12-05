/**
 * Stackra file contract:
 * Purpose: `CHECK_PHASE_NAMES`, the names of the `stackra check` phases in run order, as plain data. The CI writer checks
 *          a root runway's `ci.allowSkip` against them (an unknown name would make every CI run exit with a usage
 *          error), and it cannot import `CHECK_PHASES` itself: the `config` phase reads the CI writer, so that import
 *          would close a cycle. The phases test holds this list equal to `CHECK_PHASES`.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); the review of STA-3278 (L4: `allowSkip` against the real phase names).
 */

/** Every `stackra check` phase name, in `CHECK_PHASES` order. */
export const CHECK_PHASE_NAMES: readonly string[] = [
  "config",
  "format",
  "spelling",
  "secrets",
  "structure",
  "docs",
  "lint",
  "hooks",
  "gen",
  "typecheck",
  "catalogues",
  "commits",
  "tiers",
  "deps",
  "build",
  "migrations",
  "test",
  "test-int",
];
