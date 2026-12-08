/**
 * Stackra file contract:
 * Purpose: `CHECK_PHASES`, the phases of `stackra check` in run order: cheap and independent first (config, format, spelling,
 *          secrets need no install), then source-only (structure, docs, lint, the app's no-bypass imports), then
 *          install-needing (gen, typecheck, the app's boards and screens through the design checker, which runs only
 *          when named, as `stackra gates` does (`GATE_ONLY_PHASES`), catalogues, and the opt-in test and coverage).
 *          The `spec` phase left with the spec gate (owner's ruling of 2026-12-04).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); the quality-gate coverage audit of 2026-10-27 (proposed `stackra check`);
 *                     the owner's ruling of 2026-12-04 that Flow and the spec gate are retired; STA-3633 (the `bypass`
 *                     and `design` phases).
 */
import { BYPASS_PHASE } from "#node/constants/bypass-phase.constant";
import { CATALOGUES_PHASE } from "#node/constants/catalogues-phase.constant";
import { CONFIG_PHASE } from "#node/constants/config-phase.constant";
import { COVERAGE_PHASE } from "#node/constants/coverage-phase.constant";
import { DESIGN_PHASE } from "#node/constants/design-phase.constant";
import { DOCS_PHASE } from "#node/constants/docs-phase.constant";
import { FORMAT_PHASE } from "#node/constants/format-phase.constant";
import { GEN_PHASE } from "#node/constants/gen-phase.constant";
import { HOOKS_PHASE } from "#node/constants/hooks-phase.constant";
import { LINT_PHASE } from "#node/constants/lint-phase.constant";
import { SECRETS_PHASE } from "#node/constants/secrets-phase.constant";
import { SPELLING_PHASE } from "#node/constants/spelling-phase.constant";
import { STRUCTURE_PHASE } from "#node/constants/structure-phase.constant";
import { TEST_PHASE } from "#node/constants/test-phase.constant";
import { TYPECHECK_PHASE } from "#node/constants/typecheck-phase.constant";
import type { CheckPhase } from "#node/types/check-phase.type";

/** Every `stackra check` phase, in run order; `test` and `coverage` run only on request. */
export const CHECK_PHASES: readonly CheckPhase[] = [
  CONFIG_PHASE,
  FORMAT_PHASE,
  SPELLING_PHASE,
  SECRETS_PHASE,
  STRUCTURE_PHASE,
  DOCS_PHASE,
  LINT_PHASE,
  BYPASS_PHASE,
  HOOKS_PHASE,
  GEN_PHASE,
  TYPECHECK_PHASE,
  DESIGN_PHASE,
  CATALOGUES_PHASE,
  TEST_PHASE,
  COVERAGE_PHASE,
];
