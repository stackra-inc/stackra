/**
 * Stackra file contract:
 * Purpose: `CiPlan`, the provider-neutral description of an app's CI that a `CiRenderer` turns into files: which
 *          provider, which branch the gate guards, the `stackra check` phases CI may skip, and the setup steps before
 *          the install. It holds facts, never workflow syntax, so a second provider renders the same plan.
 * Boundary: type only; `ciPlanOf` builds it from the root runway (undefined when the app ejected).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278, answer 10).
 */
import type { CiProvider } from "#core/enums/ci-provider.enum";
import type { CiSetupStep } from "#core/types/ci-setup-step.type";

/** What the generated CI does. */
export type CiPlan = {
  /** The CI service to render for. */
  readonly provider: CiProvider;

  /** The default branch: pushes to it and pull requests into it run the gate. */
  readonly branch: string;

  /** The `stackra check` phases CI may skip when their tool is missing (`--allow-skip`); empty fails closed on all. */
  readonly allowSkip: readonly string[];

  /** Steps after the toolchain and before the install, in order. */
  readonly setup: readonly CiSetupStep[];
};
