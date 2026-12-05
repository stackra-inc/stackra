/**
 * Stackra file contract:
 * Purpose: `renderCiFiles(root)`, the CI files Runway generates for a root runway: its `CiPlan` (`ciPlanOf`) through its
 *          provider's renderer (`CI_RENDERERS`). Empty when the app ejected (`ci.eject: true`), so nothing is written
 *          or compared. `stackra gen` writes the result; `stackra gen --check` and `stackra validate` compare it.
 * Boundary: pure; never reads or writes a file.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */
import { CI_RENDERERS } from "#core/constants/ci-renderers.constant";
import { ciPlanOf } from "#core/functions/ci-plan-of.function";
import type { CiFile } from "#core/types/ci-file.type";

/**
 * The generated CI files of `root`.
 *
 * @param root - the root runway, parsed.
 * @param source - where the document came from, for the error.
 * @throws RunwayInvalidError when the `ci` block does not match its schema.
 * @example
 * renderCiFiles({ version: 3, project: "shop" }).map((file) => file.path); // [".github/workflows/ci.yml"]
 */
export function renderCiFiles(root: unknown, source = "runway.yaml"): readonly CiFile[] {
  const plan = ciPlanOf(root, source);
  return plan === undefined ? [] : CI_RENDERERS[plan.provider].render(plan);
}
