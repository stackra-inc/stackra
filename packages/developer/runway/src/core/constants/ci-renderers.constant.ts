/**
 * Stackra file contract:
 * Purpose: `CI_RENDERERS`, the one `CiRenderer` of each `CiProvider`. A new provider adds its case to `CiProvider` and
 *          its renderer here; the type makes a missing renderer a compile error.
 * Boundary: data only; `renderCiFiles` reads it.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278, answer 10).
 */
import { GITHUB_CI_RENDERER } from "#core/constants/github-ci-renderer.constant";
import type { CiProvider } from "#core/enums/ci-provider.enum";
import type { CiRenderer } from "#core/types/ci-renderer.type";

/** Each provider's renderer. */
export const CI_RENDERERS: Readonly<Record<CiProvider, CiRenderer>> = {
  github: GITHUB_CI_RENDERER,
};
