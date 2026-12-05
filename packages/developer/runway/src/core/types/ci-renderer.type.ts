/**
 * Stackra file contract:
 * Purpose: `CiRenderer`, the port every CI provider implements: it turns a provider-neutral `CiPlan` into that provider's
 *          files. Only the GitHub renderer exists (`GITHUB_CI_RENDERER`); another provider is a new `CiProvider` case and
 *          a new value of this type in `CI_RENDERERS`, and nothing else changes: the plan, `stackra gen`'s writer and
 *          the drift checks are shared. Every renderer follows the same rules: each file starts with
 *          `CI_GENERATED_MARKER` on its first line (so a hand-written file is never overwritten), the gate's job is
 *          named `Quality Gate`, its one check step is `stackra check`, and every third-party action or image is pinned
 *          by digest.
 * Boundary: type only; a renderer is pure (no file or network access), so its output is a function of the plan.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278, answers 5
 *                     and 10).
 */
import type { CiProvider } from "#core/enums/ci-provider.enum";
import type { CiFile } from "#core/types/ci-file.type";
import type { CiPlan } from "#core/types/ci-plan.type";

/** One CI provider's renderer. */
export type CiRenderer = {
  /** The provider it renders for. */
  readonly provider: CiProvider;

  /** The files of `plan`, in a stable order; the same plan always gives the same bytes. */
  readonly render: (plan: CiPlan) => readonly CiFile[];
};
