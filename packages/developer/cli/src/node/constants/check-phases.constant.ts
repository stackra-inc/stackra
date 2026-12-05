/**
 * Stackra file contract:
 * Purpose: `CHECK_PHASES`, the phases of `stackra check` in run order: cheap and independent first (config, format, spelling,
 *          secrets need no install), then source-only (structure, docs, lint), then install-needing (gen, typecheck,
 *          catalogues), then the phases that took over the steps of an app's hand-written CI (STA-3278): the commit
 *          messages, the test-tier wiring, the dependency scan, the build and the migration lint, and last the two
 *          opt-in test tiers (`--with-tests`: unit, then integration). The new phases follow `catalogues` so the
 *          earlier phases keep their numbers; the migration lint follows the build, after turbo's gen wrote the
 *          compiled migrations. The `spec` phase left with the spec gate (owner's ruling of 2026-12-04).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); the quality-gate coverage audit of 2026-10-27 (proposed `stackra check`);
 *                     the owner's ruling of 2026-12-04 that Flow and the spec gate are retired; the CI/CD ownership
 *                     design of 2026-12-04 (STA-3278: the logic of an app's CI lives in the CLI).
 */
import { BUILD_PHASE } from "#node/constants/build-phase.constant";
import { CATALOGUES_PHASE } from "#node/constants/catalogues-phase.constant";
import { COMMITS_PHASE } from "#node/constants/commits-phase.constant";
import { CONFIG_PHASE } from "#node/constants/config-phase.constant";
import { DEPS_PHASE } from "#node/constants/deps-phase.constant";
import { DOCS_PHASE } from "#node/constants/docs-phase.constant";
import { FORMAT_PHASE } from "#node/constants/format-phase.constant";
import { GEN_PHASE } from "#node/constants/gen-phase.constant";
import { HOOKS_PHASE } from "#node/constants/hooks-phase.constant";
import { LINT_PHASE } from "#node/constants/lint-phase.constant";
import { MIGRATIONS_PHASE } from "#node/constants/migrations-phase.constant";
import { SECRETS_PHASE } from "#node/constants/secrets-phase.constant";
import { SPELLING_PHASE } from "#node/constants/spelling-phase.constant";
import { STRUCTURE_PHASE } from "#node/constants/structure-phase.constant";
import { TEST_INT_PHASE } from "#node/constants/test-int-phase.constant";
import { TEST_PHASE } from "#node/constants/test-phase.constant";
import { TIERS_PHASE } from "#node/constants/tiers-phase.constant";
import { TYPECHECK_PHASE } from "#node/constants/typecheck-phase.constant";
import type { CheckPhase } from "#node/types/check-phase.type";

/** Every `stackra check` phase, in run order; `test` and `test-int` run only on request (`OPT_IN_PHASES`). */
export const CHECK_PHASES: readonly CheckPhase[] = [
  CONFIG_PHASE,
  FORMAT_PHASE,
  SPELLING_PHASE,
  SECRETS_PHASE,
  STRUCTURE_PHASE,
  DOCS_PHASE,
  LINT_PHASE,
  HOOKS_PHASE,
  GEN_PHASE,
  TYPECHECK_PHASE,
  CATALOGUES_PHASE,
  COMMITS_PHASE,
  TIERS_PHASE,
  DEPS_PHASE,
  BUILD_PHASE,
  MIGRATIONS_PHASE,
  TEST_PHASE,
  TEST_INT_PHASE,
];
